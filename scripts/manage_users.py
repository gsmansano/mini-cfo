import argparse
import getpass
import os
import re
import sys
import uuid

import psycopg2

from passwords import generate_password, hash_password

USERNAME = re.compile(r"^[a-z0-9._-]{3,40}$")
PERSONAL_GROUP = "Pessoal"
MIN_PASSWORD = 8


def connect():
    return psycopg2.connect(
        host=os.environ.get("DB_HOST", "localhost"),
        port=os.environ.get("DB_PORT", "5432"),
        user=os.environ.get("DB_USER", "postgres"),
        password=os.environ.get("DB_PASSWORD", "postgres"),
        dbname=os.environ.get("DB_NAME", "postgres"),
    )


def fail(message):
    print(f"Error: {message}", file=sys.stderr)
    sys.exit(1)


def read_password(generate):
    if generate:
        password = generate_password()
        print(f"Generated password (shown once): {password}")
        return password
    password = getpass.getpass("Password: ")
    if len(password) < MIN_PASSWORD:
        fail(f"the password needs at least {MIN_PASSWORD} characters")
    if getpass.getpass("Repeat password: ") != password:
        fail("the passwords do not match")
    return password


def clean_username(raw):
    username = raw.strip().lower()
    if not USERNAME.match(username):
        fail("usernames use 3 to 40 lowercase letters, digits, dots, dashes or underscores")
    return username


def add_business(cursor, args):
    business_id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO businesses (id, name, is_demo) VALUES (%s, %s, %s)",
        (business_id, args.name.strip(), args.demo),
    )
    print(f"Business created: {business_id}{' (demo)' if args.demo else ''}")


def ensure_personal_group(cursor, business, owner):
    cursor.execute(
        """SELECT 1 FROM category_groups
           WHERE business_id = %s AND direction = 'outflow' AND deleted_at IS NULL
             AND app.normalize_name(name) = app.normalize_name(%s)""",
        (business, PERSONAL_GROUP),
    )
    if cursor.fetchone() is not None:
        return False
    cursor.execute(
        "INSERT INTO category_groups (business_id, name, direction, created_by_user_id) VALUES (%s, %s, 'outflow', %s)",
        (business, PERSONAL_GROUP, owner),
    )
    return True


def ensure_personal(cursor, args):
    cursor.execute("SELECT name FROM businesses WHERE id = %s", (args.business,))
    row = cursor.fetchone()
    if row is None:
        fail("no business with that id")
    cursor.execute(
        "SELECT user_id::text FROM memberships WHERE business_id = %s AND role = 'owner' ORDER BY created_at, user_id",
        (args.business,),
    )
    owner = cursor.fetchone()
    if owner is None:
        fail("the business needs an owner login first (add-user --role owner)")
    created = ensure_personal_group(cursor, args.business, owner[0])
    print(f"{row[0]}: group {PERSONAL_GROUP} {'created' if created else 'already there'}")


def add_user(cursor, args):
    username = clean_username(args.username)
    cursor.execute("SELECT name FROM businesses WHERE id = %s", (args.business,))
    if cursor.fetchone() is None:
        fail("no business with that id")
    cursor.execute("SELECT 1 FROM user_credentials WHERE username = %s", (username,))
    if cursor.fetchone() is not None:
        fail("that username is taken")
    password = read_password(args.generate)
    user_id = str(uuid.uuid4())
    email = args.email or f"{username}@login.invalid"
    cursor.execute(
        "INSERT INTO users (id, email, full_name) VALUES (%s, %s, %s)",
        (user_id, email, args.name.strip()),
    )
    cursor.execute(
        "INSERT INTO memberships (user_id, business_id, role) VALUES (%s, %s, %s)",
        (user_id, args.business, args.role),
    )
    cursor.execute(
        "INSERT INTO user_credentials (user_id, username, password_hash) VALUES (%s, %s, %s)",
        (user_id, username, hash_password(password)),
    )
    print(f"Login created: {username} ({args.role})")
    if args.role == "owner" and ensure_personal_group(cursor, args.business, user_id):
        print(f"Group {PERSONAL_GROUP} created for personal spending")


def reset_password(cursor, args):
    username = clean_username(args.username)
    cursor.execute("SELECT user_id FROM user_credentials WHERE username = %s", (username,))
    if cursor.fetchone() is None:
        fail("no login with that username")
    password = read_password(args.generate)
    cursor.execute(
        """
        UPDATE user_credentials
        SET password_hash = %s, session_version = session_version + 1,
            failed_attempts = 0, locked_until = NULL, updated_at = now()
        WHERE username = %s
        """,
        (hash_password(password), username),
    )
    print(f"Password reset for {username}; their open sessions are logged out")


def set_demo(cursor, args):
    cursor.execute(
        "UPDATE businesses SET is_demo = %s WHERE id = %s RETURNING name",
        (not args.off, args.business),
    )
    row = cursor.fetchone()
    if row is None:
        fail("no business with that id")
    print(f"{row[0]} is {'no longer ' if args.off else ''}a demo business")


def list_logins(cursor, args):
    cursor.execute(
        """
        SELECT b.name, b.is_demo, m.role, u.full_name, c.username, b.id::text, u.id::text
        FROM memberships m
        JOIN businesses b ON b.id = m.business_id
        JOIN users u ON u.id = m.user_id
        LEFT JOIN user_credentials c ON c.user_id = m.user_id
        WHERE %s::uuid IS NULL OR m.business_id = %s::uuid
        ORDER BY b.name, m.role, u.full_name
        """,
        (args.business, args.business),
    )
    for name, is_demo, role, full_name, username, business_id, user_id in cursor.fetchall():
        demo = " (demo)" if is_demo else ""
        ids = f" | business {business_id} | user {user_id}" if args.ids else ""
        print(f"{name}{demo} | {role} | {full_name} | {username or '(no login)'}{ids}")


def parser():
    root = argparse.ArgumentParser(description="Create logins and reset passwords (runs as the database superuser).")
    commands = root.add_subparsers(dest="command", required=True)

    business = commands.add_parser("add-business", help="create a business")
    business.add_argument("--name", required=True)
    business.add_argument("--demo", action="store_true", help="a demo business: its owner may switch to the staff view")
    business.set_defaults(run=add_business)

    user = commands.add_parser("add-user", help="create a user with a login in one business")
    user.add_argument("--business", required=True, help="business id")
    user.add_argument("--username", required=True)
    user.add_argument("--name", required=True, help="full name shown in the app")
    user.add_argument("--role", required=True, choices=["owner", "staff"])
    user.add_argument("--email", help="optional; a placeholder is stored when left out")
    user.add_argument("--generate", action="store_true", help="generate a password instead of typing one")
    user.set_defaults(run=add_user)

    reset = commands.add_parser("reset-password", help="set a new password and log the user out everywhere")
    reset.add_argument("--username", required=True)
    reset.add_argument("--generate", action="store_true")
    reset.set_defaults(run=reset_password)

    logins = commands.add_parser("list", help="list members and their usernames")
    logins.add_argument("--business", help="business id; all businesses when left out")
    logins.add_argument("--ids", action="store_true", help="also print the business and user ids")
    logins.set_defaults(run=list_logins)

    demo = commands.add_parser("set-demo", help="mark a business as a demo business (or undo it with --off)")
    demo.add_argument("--business", required=True, help="business id")
    demo.add_argument("--off", action="store_true")
    demo.set_defaults(run=set_demo)

    personal = commands.add_parser("ensure-personal", help="create the fixed Pessoal expense group when the business lacks it")
    personal.add_argument("--business", required=True, help="business id")
    personal.set_defaults(run=ensure_personal)
    return root


def main():
    args = parser().parse_args()
    conn = connect()
    try:
        with conn:
            with conn.cursor() as cursor:
                args.run(cursor, args)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
