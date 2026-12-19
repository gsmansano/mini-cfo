import argparse
import json
import os
import re
import sys
import unicodedata
import uuid

DIRECTIONS = ("inflow", "outflow")
EXPENSE_TYPES = ("fixed", "variable", "exceptional")
MAX_NAME_LENGTH = 60


class PlanError(ValueError):
    pass


def normalize(name):
    stripped = "".join(c for c in unicodedata.normalize("NFKD", name.strip()) if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", stripped.lower())


def clean_name(raw, where):
    if not isinstance(raw, str) or not raw.strip():
        raise PlanError(f"{where}: the name is empty")
    name = re.sub(r"\s+", " ", raw.strip())
    if len(name) > MAX_NAME_LENGTH:
        raise PlanError(f"{where}: '{name}' is longer than {MAX_NAME_LENGTH} characters")
    return name


def check_expense_type(value, direction, where):
    if direction == "inflow":
        if value is not None:
            raise PlanError(f"{where}: money coming in has no expense type")
        return None
    if value not in EXPENSE_TYPES:
        raise PlanError(f"{where}: the expense type must be one of {', '.join(EXPENSE_TYPES)}")
    return value


def parse_category(raw, group, where):
    if isinstance(raw, str):
        raw = {"name": raw}
    if not isinstance(raw, dict) or set(raw) - {"name", "expense_type"}:
        raise PlanError(f"{where}: a category is a name or {{\"name\", \"expense_type\"}}")
    name = clean_name(raw.get("name"), where)
    expense_type = raw.get("expense_type", group["expense_type"])
    return {"name": name, "expense_type": check_expense_type(expense_type, group["direction"], f"{where} '{name}'")}


def parse_group(raw, index):
    where = f"group {index + 1}"
    if not isinstance(raw, dict) or set(raw) - {"name", "direction", "expense_type", "categories"}:
        raise PlanError(f"{where}: a group has name, direction, categories and, for money going out, expense_type")
    direction = raw.get("direction")
    if direction not in DIRECTIONS:
        raise PlanError(f"{where}: direction must be inflow or outflow")
    name = clean_name(raw.get("name"), where)
    where = f"group '{name}'"
    default_type = raw.get("expense_type")
    if default_type is not None:
        check_expense_type(default_type, direction, where)
    group = {"name": name, "direction": direction, "expense_type": default_type}
    categories = raw.get("categories")
    if not isinstance(categories, list) or not categories:
        raise PlanError(f"{where}: list at least one category")
    group["categories"] = [parse_category(item, group, where) for item in categories]
    return group


def parse_plan(document):
    if not isinstance(document, dict) or set(document) != {"groups"} or not isinstance(document["groups"], list):
        raise PlanError('the file holds one object: {"groups": [...]}')
    groups = [parse_group(raw, index) for index, raw in enumerate(document["groups"])]
    seen_groups, seen_categories = set(), set()
    for group in groups:
        key = (group["direction"], normalize(group["name"]))
        if key in seen_groups:
            raise PlanError(f"group '{group['name']}' appears twice")
        seen_groups.add(key)
        for category in group["categories"]:
            key = (group["direction"], normalize(category["name"]))
            if key in seen_categories:
                raise PlanError(f"category '{category['name']}' appears twice for the same direction")
            seen_categories.add(key)
    return groups


def fail(message):
    print(f"Error: {message}", file=sys.stderr)
    sys.exit(1)


def connect():
    import psycopg2

    try:
        return psycopg2.connect(
            host=os.environ.get("DB_HOST", "localhost"),
            port=os.environ.get("DB_PORT", "5432"),
            user=os.environ.get("DB_USER", "postgres"),
            password=os.environ.get("DB_PASSWORD", "postgres"),
            dbname=os.environ.get("DB_NAME", "postgres"),
        )
    except psycopg2.OperationalError:
        fail("could not connect to the database (locally, start it with `make dev-db`)")


def resolve_business(cursor, business):
    cursor.execute("SELECT name FROM businesses WHERE id = %s", (business,))
    row = cursor.fetchone()
    if row is None:
        fail("no business with that id")
    cursor.execute(
        "SELECT user_id::text FROM memberships WHERE business_id = %s AND role = 'owner' ORDER BY created_at, user_id",
        (business,),
    )
    owner = cursor.fetchone()
    if owner is None:
        fail("the business needs an owner login first (manage_users.py add-user --role owner)")
    return row[0], owner[0]


def find_group(cursor, business, group):
    cursor.execute(
        """SELECT id::text FROM category_groups
           WHERE business_id = %s AND direction = %s AND deleted_at IS NULL
             AND app.normalize_name(name) = app.normalize_name(%s)""",
        (business, group["direction"], group["name"]),
    )
    row = cursor.fetchone()
    return row[0] if row else None


def find_category(cursor, business, direction, name):
    cursor.execute(
        """SELECT c.name, g.name FROM financial_categories c JOIN category_groups g ON g.id = c.group_id
           WHERE c.business_id = %s AND c.direction = %s AND c.deleted_at IS NULL
             AND app.normalize_name(c.name) = app.normalize_name(%s)""",
        (business, direction, name),
    )
    return cursor.fetchone()


def apply_plan(cursor, business, owner, groups):
    added = 0
    for group in groups:
        group_id = find_group(cursor, business, group)
        print(f"{group['name']} ({group['direction']}){'' if group_id else ' [new group]'}")
        if group_id is None:
            cursor.execute(
                """INSERT INTO category_groups (business_id, name, direction, created_by_user_id)
                   VALUES (%s, %s, %s, %s) RETURNING id::text""",
                (business, group["name"], group["direction"], owner),
            )
            group_id = cursor.fetchone()[0]
        for category in group["categories"]:
            existing = find_category(cursor, business, group["direction"], category["name"])
            if existing:
                print(f"  = {category['name']}: already there (in '{existing[1]}')")
                continue
            cursor.execute(
                """INSERT INTO financial_categories (business_id, name, direction, group_id, expense_type,
                     created_by_user_id, approval_status, approved_by_user_id, approved_at)
                   VALUES (%s, %s, %s, %s, %s, %s, 'approved', %s, now())""",
                (business, category["name"], group["direction"], group_id, category["expense_type"], owner, owner),
            )
            added += 1
            print(f"  + {category['name']}{' (' + category['expense_type'] + ')' if category['expense_type'] else ''}")
    return added


def main():
    parser = argparse.ArgumentParser(
        description="Add category groups and categories from a JSON file to a business (runs as the database superuser)."
    )
    parser.add_argument("--business", required=True, help="business id")
    parser.add_argument("--file", required=True, help='JSON file: {"groups": [...]}, see scripts/categories/starter.json')
    parser.add_argument("--apply", action="store_true", help="write the changes; without it nothing is saved")
    args = parser.parse_args()
    try:
        business = str(uuid.UUID(args.business))
    except ValueError:
        fail("the business id is not a valid id")
    try:
        with open(args.file, encoding="utf-8") as handle:
            groups = parse_plan(json.load(handle))
    except OSError as error:
        fail(f"cannot read the file: {error.strerror}")
    except json.JSONDecodeError as error:
        fail(f"the file is not valid JSON (line {error.lineno})")
    except PlanError as error:
        fail(str(error))

    conn = connect()
    try:
        with conn.cursor() as cursor:
            name, owner = resolve_business(cursor, business)
            print(f"Business: {name}")
            added = apply_plan(cursor, business, owner, groups)
        if args.apply:
            conn.commit()
            print(f"Saved: {added} categories added.")
        else:
            conn.rollback()
            print(f"Dry run: {added} categories would be added. Run again with --apply to save.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
