import argparse
import os
import random
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import psycopg2

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASS = os.environ.get("DB_PASSWORD", "postgres")
DB_NAME = os.environ.get("DB_NAME", "postgres")

BUSINESS = "00000000-0000-0000-0000-000000000001"
OWNER = "22222222-bbbb-2222-bbbb-222222222222"
STAFF = "33333333-cccc-3333-cccc-333333333333"
SOURCE = "demo"
MONTHS_BACK = 15
MONTHS_AHEAD = 2

VENDAS = "11111111-1111-1111-1111-111111111111"
INSUMOS = "22222222-2222-2222-2222-222222222222"
SALARIOS = "33333333-3333-3333-3333-333333333333"
SERVICOS = "44444444-4444-4444-4444-444444444444"
ALUGUEL = "55555555-5555-5555-5555-555555555555"

DEMO_CATEGORIES = [
    ("d0000000-0000-4000-8000-000000000001", "Atendimento", "inflow", "Faturamento", None),
    ("d0000000-0000-4000-8000-000000000002", "Pacotes", "inflow", "Faturamento", None),
    ("d0000000-0000-4000-8000-000000000003", "Energia", "outflow", "Contas da casa", "fixed"),
    ("d0000000-0000-4000-8000-000000000004", "Internet", "outflow", "Contas da casa", "fixed"),
    ("d0000000-0000-4000-8000-000000000005", "Contador", "outflow", "Serviços de terceiros", "fixed"),
    ("d0000000-0000-4000-8000-000000000006", "Taxas de cartão", "outflow", "Financeiro", "variable"),
    ("d0000000-0000-4000-8000-000000000007", "Manutenção", "outflow", "Imóvel", "exceptional"),
    ("d0000000-0000-4000-8000-000000000008", "Equipamentos", "outflow", "Investimentos", "exceptional"),
]
ATENDIMENTO, PACOTES, ENERGIA, INTERNET, CONTADOR, TAXAS, MANUTENCAO, EQUIPAMENTOS = (c[0] for c in DEMO_CATEGORIES)
DEMO_CATEGORY_IDS = [c[0] for c in DEMO_CATEGORIES]
DEMO_GROUP_NAMES = sorted({c[3] for c in DEMO_CATEGORIES})

SALE_CATEGORIES = [(ATENDIMENTO, 120, 280, 5), (SERVICOS, 80, 200, 3), (VENDAS, 30, 150, 3), (PACOTES, 400, 900, 1)]
METHODS = [("Pix", 45), ("Cartão de crédito", 20), ("Cartão de débito", 15), ("Dinheiro", 15), ("Transferência", 5)]


def connect():
    try:
        return psycopg2.connect(host=DB_HOST, port=DB_PORT, user=DB_USER, password=DB_PASS, dbname=DB_NAME)
    except psycopg2.OperationalError:
        print("Could not connect to the database. Start it with `make dev-db`.")
        sys.exit(1)


def money(rng, low, high):
    return Decimal(rng.randint(low * 100, high * 100)) / 100


def month_start(day, offset):
    month = day.month - 1 + offset
    return date(day.year + month // 12, month % 12 + 1, 1)


def clamp_day(first, day):
    next_month = month_start(first, 1)
    return min(first.replace(day=day), next_month - timedelta(days=1))


class Builder:
    def __init__(self, today):
        self.today = today
        self.rng = random.Random(42)
        self.groups = []
        self.client = 0

    def add(self, entry_type, items, competence, payment_date=None, payments=None, created_by=OWNER,
            status="approved", description=None):
        if payments is None:
            payments = [(self.method(), sum(amount for _, amount in items))]
        self.groups.append({
            "id": str(uuid.uuid4()),
            "entry_type": entry_type,
            "items": items,
            "payments": payments,
            "competence": competence,
            "payment_date": payment_date,
            "created_by": created_by,
            "status": status,
            "description": description,
        })

    def method(self):
        return self.rng.choices([m for m, _ in METHODS], weights=[w for _, w in METHODS])[0]

    def client_name(self):
        self.client = self.client % 120 + 1
        return f"Cliente {self.client:03d}"

    def sale_items(self):
        rng = self.rng
        count = 2 if rng.random() < 0.12 else 1
        picks = rng.choices(SALE_CATEGORIES, weights=[c[3] for c in SALE_CATEGORIES], k=count)
        return [(category, money(rng, low, high)) for category, low, high, _ in picks]

    def sale_payments(self, items):
        total = sum(amount for _, amount in items)
        if self.rng.random() < 0.08 and total >= 100:
            first = (total * Decimal("0.6")).quantize(Decimal("0.01"))
            return [("Pix", first), ("Cartão de crédito", total - first)]
        return [(self.method(), total)]

    def sales(self, start, end):
        rng = self.rng
        day = start
        while day <= end:
            weekday = day.weekday()
            count = 0 if weekday == 6 else rng.randint(0, 3) if weekday == 5 else rng.randint(2, 5)
            for _ in range(count):
                items = self.sale_items()
                payments = self.sale_payments(items)
                paid_on = day
                if len(payments) == 1 and payments[0][0] == "Cartão de crédito" and rng.random() < 0.3:
                    later = day + timedelta(days=30)
                    paid_on = later if later <= self.today else day
                created_by = STAFF if rng.random() < 0.3 else OWNER
                self.add("inflow", items, day, paid_on, payments, created_by=created_by, description=self.client_name())
            day += timedelta(days=1)

    def monthly_bills(self, first):
        rng = self.rng
        bills = [
            (ALUGUEL, 5, Decimal("3000.00"), "Pix", "Aluguel"),
            (SALARIOS, 5, Decimal("5200.00"), "Transferência", "Salários"),
            (ENERGIA, 10, money(rng, 320, 560), "Boleto", "Conta de luz"),
            (INTERNET, 15, Decimal("129.90"), "Boleto", "Internet"),
            (CONTADOR, 20, Decimal("650.00"), "Boleto", "Honorários do contador"),
        ]
        for category, day_of_month, amount, method, description in bills:
            due = clamp_day(first, day_of_month)
            paid_on = due if due <= self.today else None
            self.add("outflow", [(category, amount)], due, paid_on, [(method, amount)], description=description)

    def supplies(self, start, end):
        day = start + timedelta(days=(2 - start.weekday()) % 7)
        while day <= end:
            amount = money(self.rng, 180, 900)
            paid_on = day if day <= self.today else None
            self.add("outflow", [(INSUMOS, amount)], day, paid_on, [(self.method(), amount)], description="Compra de insumos")
            day += timedelta(days=7)

    def card_fees(self, first):
        due = clamp_day(first, 28)
        if due > self.today:
            return
        amount = money(self.rng, 90, 260)
        self.add("outflow", [(TAXAS, amount)], due, due, [("Pix", amount)], description="Taxas da maquininha")

    def exceptional(self):
        today = self.today
        for days_ago, category, amount, description in [
            (400, EQUIPAMENTOS, Decimal("4800.00"), "Ar-condicionado novo"),
            (260, MANUTENCAO, Decimal("850.00"), "Conserto do encanamento"),
            (120, MANUTENCAO, Decimal("1200.00"), "Pintura da recepção"),
            (45, EQUIPAMENTOS, Decimal("2300.00"), "Computador da recepção"),
        ]:
            day = today - timedelta(days=days_ago)
            self.add("outflow", [(category, amount)], day, day, [("Cartão de crédito", amount)], description=description)

    def open_items(self):
        today = self.today
        for days_ago, category, amount, description in [
            (40, MANUTENCAO, Decimal("480.00"), "Conserto da porta (em atraso)"),
            (18, INSUMOS, Decimal("615.40"), "Insumos a prazo (em atraso)"),
            (6, ENERGIA, Decimal("88.30"), "Taxa de religação (em atraso)"),
        ]:
            self.add("outflow", [(category, amount)], today - timedelta(days=days_ago), None,
                     [("Boleto", amount)], description=description)
        for days_ago, category, amount in [(35, ATENDIMENTO, Decimal("240.00")), (21, PACOTES, Decimal("750.00")),
                                           (9, SERVICOS, Decimal("160.00"))]:
            self.add("inflow", [(category, amount)], today - timedelta(days=days_ago), None,
                     [("Pix", amount)], description=f"{self.client_name()} (fiado)")
        for days_ahead, category, amount in [(4, PACOTES, Decimal("890.00")), (12, ATENDIMENTO, Decimal("260.00")),
                                             (25, PACOTES, Decimal("650.00")), (48, PACOTES, Decimal("900.00"))]:
            self.add("inflow", [(category, amount)], today + timedelta(days=days_ahead), None,
                     [("Pix", amount)], description=f"{self.client_name()} (a receber)")
        for days_ahead, category, amount, description in [(9, MANUTENCAO, Decimal("1350.00"), "Reforma do banheiro (parcela)"),
                                                          (33, EQUIPAMENTOS, Decimal("1890.00"), "Cadeira nova (parcela)")]:
            self.add("outflow", [(category, amount)], today + timedelta(days=days_ahead), None,
                     [("Boleto", amount)], description=description)

    def review_queue(self):
        today = self.today
        for days_ago, category, amount, entry_type in [
            (0, ATENDIMENTO, Decimal("180.00"), "inflow"),
            (1, VENDAS, Decimal("65.00"), "inflow"),
            (1, SERVICOS, Decimal("140.00"), "inflow"),
            (2, INSUMOS, Decimal("92.50"), "outflow"),
        ]:
            day = today - timedelta(days=days_ago)
            self.add(entry_type, [(category, amount)], day, day, [("Dinheiro", amount)], created_by=STAFF,
                     status="pending", description="Lançamento da equipe")
        day = today - timedelta(days=3)
        self.add("inflow", [(VENDAS, Decimal("999.00"))], day, day, [("Pix", Decimal("999.00"))], created_by=STAFF,
                 status="rejected", description="Valor digitado errado")

    def build(self):
        first = month_start(self.today, -MONTHS_BACK)
        last_month = month_start(self.today, MONTHS_AHEAD)
        month = first
        while month <= last_month:
            self.monthly_bills(month)
            self.card_fees(month)
            month = month_start(month, 1)
        self.sales(first, self.today)
        self.supplies(first, self.today)
        self.exceptional()
        self.open_items()
        self.review_queue()
        return self.groups


def expense_types(cursor):
    cursor.execute("SELECT id::text, expense_type FROM financial_categories WHERE business_id = %s", (BUSINESS,))
    return dict(cursor.fetchall())


def find_or_create_group(cursor, name, direction):
    cursor.execute(
        """SELECT id::text FROM category_groups
           WHERE business_id = %s AND direction = %s AND deleted_at IS NULL
             AND app.normalize_name(name) = app.normalize_name(%s)""",
        (BUSINESS, direction, name),
    )
    row = cursor.fetchone()
    if row:
        return row[0]
    cursor.execute(
        """INSERT INTO category_groups (business_id, name, direction, created_by_user_id)
           VALUES (%s, %s, %s, %s) RETURNING id::text""",
        (BUSINESS, name, direction, OWNER),
    )
    return cursor.fetchone()[0]


def seed(conn):
    cursor = conn.cursor()
    cursor.execute("SELECT count(*) FROM ledger_entries WHERE business_id = %s AND source = %s", (BUSINESS, SOURCE))
    if cursor.fetchone()[0] > 0:
        print("Demo data is already there. Run `make demo-clear` first to rebuild it.")
        return
    cursor.execute("SELECT count(*) FROM businesses WHERE id = %s", (BUSINESS,))
    if cursor.fetchone()[0] == 0:
        print("The dev business is missing. Run `make db-reset` first.")
        return

    for category_id, name, direction, group, expense_type in DEMO_CATEGORIES:
        cursor.execute(
            """INSERT INTO financial_categories (id, business_id, name, direction, group_id, expense_type,
                 created_by_user_id, approval_status, approved_by_user_id, approved_at)
               VALUES (%s, %s, %s, %s, %s, %s, %s, 'approved', %s, now())
               ON CONFLICT DO NOTHING""",
            (category_id, BUSINESS, name, direction, find_or_create_group(cursor, group, direction), expense_type,
             OWNER, OWNER),
        )
    types = expense_types(cursor)
    groups = Builder(date.today()).build()

    for group in groups:
        payment_method = group["payments"][0][0] if len(group["payments"]) == 1 else None
        description = group["description"] or "Lançamento"
        reviewed = group["status"] != "pending"
        for category, amount in group["items"]:
            cursor.execute(
                """INSERT INTO ledger_entries (entry_group_id, business_id, category_id, description, amount, entry_type,
                     payment_method, competence_date, payment_date, source, approval_status, approved_by_user_id,
                     approved_at, created_by_user_id, expense_type)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (group["id"], BUSINESS, category, description, amount, group["entry_type"], payment_method,
                 group["competence"], group["payment_date"], SOURCE, group["status"],
                 OWNER if reviewed else None, datetime.now(timezone.utc) if reviewed else None, group["created_by"],
                 types.get(category) if group["entry_type"] == "outflow" else None),
            )
        for method, amount in group["payments"]:
            cursor.execute(
                """INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
                   VALUES (%s, %s, %s, %s, %s)""",
                (BUSINESS, group["id"], method, amount, group["created_by"]),
            )
    conn.commit()

    open_past = sum(1 for g in groups if g["payment_date"] is None and g["competence"] < date.today() and g["status"] == "approved")
    open_future = sum(1 for g in groups if g["payment_date"] is None and g["competence"] >= date.today())
    pending = sum(1 for g in groups if g["status"] == "pending")
    print(f"Demo data seeded: {len(groups)} entries ({open_past} overdue, {open_future} open in the future, {pending} waiting for review).")


def clear(conn):
    cursor = conn.cursor()
    demo_groups = "SELECT entry_group_id FROM ledger_entries WHERE business_id = %s AND source = %s"
    cursor.execute(f"DELETE FROM ledger_entry_payments WHERE business_id = %s AND entry_group_id IN ({demo_groups})",
                   (BUSINESS, BUSINESS, SOURCE))
    cursor.execute(
        """DELETE FROM ledger_entry_history WHERE ledger_entry_id IN
             (SELECT id FROM ledger_entries WHERE business_id = %s AND source = %s)""",
        (BUSINESS, SOURCE),
    )
    cursor.execute("DELETE FROM ledger_entries WHERE business_id = %s AND source = %s", (BUSINESS, SOURCE))
    entries = cursor.rowcount
    cursor.execute(
        """DELETE FROM financial_categories c WHERE c.id = ANY(%s::uuid[])
             AND NOT EXISTS (SELECT 1 FROM ledger_entries e WHERE e.category_id = c.id)""",
        (DEMO_CATEGORY_IDS,),
    )
    cursor.execute(
        """DELETE FROM category_groups g WHERE g.business_id = %s AND g.name = ANY(%s)
             AND NOT EXISTS (SELECT 1 FROM financial_categories c WHERE c.group_id = g.id)""",
        (BUSINESS, DEMO_GROUP_NAMES),
    )
    conn.commit()
    print(f"Demo data cleared: {entries} entry lines removed; demo categories still used by other entries were kept.")


def main():
    parser = argparse.ArgumentParser(description="Seed or clear fake demo data for the dev business.")
    parser.add_argument("--clear", action="store_true", help="remove the demo data instead of adding it")
    args = parser.parse_args()
    conn = connect()
    try:
        clear(conn) if args.clear else seed(conn)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
