import argparse
import calendar
import json
import os
import random
import sys
import uuid
from datetime import date, datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

import psycopg2

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASS = os.environ.get("DB_PASSWORD", "postgres")
DB_NAME = os.environ.get("DB_NAME", "postgres")

DEV_BUSINESS = "00000000-0000-0000-0000-000000000001"
DEV_OWNER = "22222222-bbbb-2222-bbbb-222222222222"
DEV_STAFF = "33333333-cccc-3333-cccc-333333333333"
SOURCE = "demo"
MONTHS_BACK = 15
MONTHS_AHEAD = 2
HORIZON_MONTHS = 12
LAST_DATE = date(2099, 12, 31)

PERSONAL_GROUP = "Pessoal"

BASE_CATEGORY_DEFS = [
    ("11111111-1111-1111-1111-111111111111", "Vendas", "inflow", "Faturamento", None, False),
    ("22222222-2222-2222-2222-222222222222", "Insumos", "outflow", "Custos Variáveis", "variable", False),
    ("33333333-3333-3333-3333-333333333333", "Salários", "outflow", "Despesas Fixas", "fixed", False),
    ("44444444-4444-4444-4444-444444444444", "Serviços", "inflow", "Faturamento", None, False),
    ("55555555-5555-5555-5555-555555555555", "Aluguel", "outflow", "Despesas Fixas", "fixed", False),
]

DEMO_CATEGORY_DEFS = [
    ("d0000000-0000-4000-8000-000000000001", "Atendimento", "inflow", "Faturamento", None, False),
    ("d0000000-0000-4000-8000-000000000002", "Pacotes", "inflow", "Faturamento", None, False),
    ("d0000000-0000-4000-8000-000000000003", "Energia", "outflow", "Contas da casa", "fixed", False),
    ("d0000000-0000-4000-8000-000000000004", "Internet", "outflow", "Contas da casa", "fixed", False),
    ("d0000000-0000-4000-8000-000000000005", "Contador", "outflow", "Serviços de terceiros", "fixed", False),
    ("d0000000-0000-4000-8000-000000000006", "Taxas de cartão", "outflow", "Financeiro", "variable", False),
    ("d0000000-0000-4000-8000-000000000007", "Manutenção", "outflow", "Imóvel", "exceptional", False),
    ("d0000000-0000-4000-8000-000000000008", "Equipamentos", "outflow", "Investimentos", "exceptional", False),
    ("d0000000-0000-4000-8000-000000000009", "Limpeza", "outflow", "Serviços de terceiros", "fixed", False),
    ("d0000000-0000-4000-8000-00000000000a", "Software", "outflow", "Serviços de terceiros", "fixed", False),
    ("d0000000-0000-4000-8000-00000000000b", "Impostos e taxas", "outflow", "Impostos", "fixed", False),
    ("d0000000-0000-4000-8000-00000000000c", "Sublocação", "inflow", "Outras receitas", None, False),
    ("d0000000-0000-4000-8000-00000000000d", "Brindes", "outflow", "Marketing", "variable", True),
    ("d0000000-0000-4000-8000-00000000000e", "Consultoria", "inflow", "Faturamento", None, True),
    ("d0000000-0000-4000-8000-00000000000f", "Casa", "outflow", PERSONAL_GROUP, "fixed", False),
    ("d0000000-0000-4000-8000-000000000010", "Conta pessoal", "outflow", PERSONAL_GROUP, "variable", False),
]
DELETED_GROUPS = [("Marketing", "outflow")]
EMPTY_GROUPS = [("Eventos", "outflow")]


def series_id(number):
    return f"d1000000-0000-4000-8000-{number:012d}"


FEES_ON_DAYS_AGO = 120
CREDIT = "Cartão de crédito"
DEBIT = "Cartão de débito"
FEE_TABLE_DEFS = [
    ("d2000000-0000-4000-8000-000000000001", "Maquininha", Decimal("1.390"),
     ["3.150", "4.590", "5.290", "5.990", "6.690", "7.390", "8.090", "8.790", "9.490", "10.190", "10.890", "11.590"]),
    ("d2000000-0000-4000-8000-000000000002", "Link de pagamento", Decimal("1.990"),
     ["4.290", "5.390", "6.090", "6.790", "7.490", "8.190", "8.890", "9.590", "10.290", "10.990", "11.690", "12.390"]),
]
INSTALLMENT_WEIGHTS = [(1, 60), (2, 15), (3, 15), (6, 7), (10, 3)]
SAVED_CARD_DEFS = [
    ("d3000000-0000-4000-8000-000000000001", "Cartão roxo", "Nubank", "Mastercard", "credit", CREDIT),
    ("d3000000-0000-4000-8000-000000000002", "Cartão da conta", "Banco do Brasil", "Visa", "debit", DEBIT),
]

METHODS = [("Pix", 45), ("Cartão de crédito", 20), ("Cartão de débito", 15), ("Dinheiro", 15), ("Transferência", 5)]


def configure(business, owner, staff):
    global BUSINESS, OWNER, STAFF, VENDAS, INSUMOS, SALARIOS, SERVICOS, ALUGUEL, DEMO_CATEGORIES, SEEDED_CATEGORIES
    global ATENDIMENTO, PACOTES, ENERGIA, INTERNET, CONTADOR, TAXAS, MANUTENCAO, EQUIPAMENTOS, LIMPEZA, SOFTWARE
    global IMPOSTOS, SUBLOCACAO, BRINDES, CONSULTORIA, CASA, CONTA_PESSOAL, DEMO_CATEGORY_IDS, DEMO_GROUP_NAMES, DEMO_SERIES_IDS
    global RENT_SERIES, SALARY_SERIES, INTERNET_SERIES, ACCOUNTANT_SERIES, CLEANING_SERIES, PEST_SERIES, PERMIT_SERIES
    global WASTE_SERIES, SUBLET_SERIES, SOFTWARE_SERIES, CHAIR_PLAN, BATHROOM_PLAN, PACKAGE_PLAN, STAFF_PLAN
    global FEE_TABLES, DEMO_FEE_TABLE_IDS, SAVED_CARDS, DEMO_SAVED_CARD_IDS, SALE_CATEGORIES

    dev = business == DEV_BUSINESS

    def scoped(value):
        return value if dev else str(uuid.uuid5(uuid.UUID(business), value))

    def rekey(rows):
        return [(scoped(row[0]),) + tuple(row[1:]) for row in rows]

    BUSINESS, OWNER, STAFF = business, owner, staff
    base = rekey(BASE_CATEGORY_DEFS)
    VENDAS, INSUMOS, SALARIOS, SERVICOS, ALUGUEL = (c[0] for c in base)
    DEMO_CATEGORIES = rekey(DEMO_CATEGORY_DEFS)
    (ATENDIMENTO, PACOTES, ENERGIA, INTERNET, CONTADOR, TAXAS, MANUTENCAO, EQUIPAMENTOS, LIMPEZA, SOFTWARE,
     IMPOSTOS, SUBLOCACAO, BRINDES, CONSULTORIA, CASA, CONTA_PESSOAL) = (c[0] for c in DEMO_CATEGORIES)
    SEEDED_CATEGORIES = DEMO_CATEGORIES if dev else base + DEMO_CATEGORIES
    DEMO_CATEGORY_IDS = [c[0] for c in SEEDED_CATEGORIES]
    DEMO_GROUP_NAMES = sorted(({c[3] for c in SEEDED_CATEGORIES} | {name for name, _ in EMPTY_GROUPS}) - {PERSONAL_GROUP})

    DEMO_SERIES_IDS = [scoped(series_id(n)) for n in range(1, 15)]
    (RENT_SERIES, SALARY_SERIES, INTERNET_SERIES, ACCOUNTANT_SERIES, CLEANING_SERIES, PEST_SERIES, PERMIT_SERIES,
     WASTE_SERIES, SUBLET_SERIES, SOFTWARE_SERIES, CHAIR_PLAN, BATHROOM_PLAN, PACKAGE_PLAN, STAFF_PLAN) = DEMO_SERIES_IDS

    FEE_TABLES = rekey(FEE_TABLE_DEFS)
    DEMO_FEE_TABLE_IDS = [t[0] for t in FEE_TABLES]
    SAVED_CARDS = rekey(SAVED_CARD_DEFS)
    DEMO_SAVED_CARD_IDS = [c[0] for c in SAVED_CARDS]
    SALE_CATEGORIES = [(ATENDIMENTO, 120, 280, 5), (SERVICOS, 80, 200, 3), (VENDAS, 30, 150, 3), (PACOTES, 400, 900, 1)]


def fail(message):
    print(f"Error: {message}", file=sys.stderr)
    sys.exit(1)


def resolve_members(cursor, business):
    cursor.execute("SELECT is_demo FROM businesses WHERE id = %s", (business,))
    row = cursor.fetchone()
    if row is None:
        fail("no business with that id" + (" (run `make db-reset` for the dev business)" if business == DEV_BUSINESS else ""))
    if not row[0]:
        fail("fake data goes only into a demo business (manage_users.py set-demo)")
    if business == DEV_BUSINESS:
        return DEV_OWNER, DEV_STAFF
    cursor.execute(
        "SELECT user_id::text, role FROM memberships WHERE business_id = %s ORDER BY created_at, user_id",
        (business,),
    )
    members = cursor.fetchall()
    owner = next((user for user, role in members if role == "owner"), None)
    staff = next((user for user, role in members if role == "staff"), None)
    if owner is None or staff is None:
        fail("the demo business needs an owner and a staff login (manage_users.py add-user --role staff)")
    return owner, staff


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


def add_months(day, months):
    total = day.year * 12 + day.month - 1 + months
    year, month = divmod(total, 12)
    return date(year, month + 1, min(day.day, calendar.monthrange(year, month + 1)[1]))


def occurrence_date(start, frequency, interval, index):
    step = interval * index
    if frequency == "day":
        return start + timedelta(days=step)
    if frequency == "week":
        return start + timedelta(days=step * 7)
    if frequency == "month":
        return add_months(start, step)
    return add_months(start, step * 12)


def occurrence_dates(start, frequency, interval, end_date, count, through):
    last = min(through, end_date or LAST_DATE, LAST_DATE)
    dates = []
    index = 0
    while count is None or index < count:
        day = occurrence_date(start, frequency, interval, index)
        if day > last:
            break
        dates.append(day)
        index += 1
    return dates


def cents(amount):
    return f"{amount:.2f}"


class Builder:
    def __init__(self, today, category_types):
        self.today = today
        self.category_types = category_types
        self.rng = random.Random(42)
        self.groups = []
        self.series = []
        self.client = 0
        self.bills_paid = 0

    def add(self, entry_type, items, competence, payment_date=None, payments=None, created_by=None,
            status="approved", description=None, created_on=None, edit=None, deleted_by=None):
        created_by = created_by or OWNER
        items = [item if len(item) == 3 else (item[0], item[1], None) for item in items]
        if payments is None:
            payments = [(self.method(), sum(amount for _, amount, _ in items))]
        if payment_date is not None:
            payments = [(self.bill_paid_with() if method == "Boleto" else method, amount) for method, amount in payments]
        group = {
            "id": str(uuid.uuid4()),
            "entry_type": entry_type,
            "items": items,
            "payments": payments,
            "competence": competence,
            "payment_date": payment_date,
            "created_by": created_by,
            "status": status,
            "description": description,
            "created_on": created_on or min(competence, self.today),
            "edit": edit,
            "deleted_by": deleted_by,
            "series": None,
        }
        self.groups.append(group)
        return group

    def bill_paid_with(self):
        self.bills_paid += 1
        return "Dinheiro" if self.bills_paid % 3 == 0 else "Pix"

    def method(self):
        return self.rng.choices([m for m, _ in METHODS], weights=[w for _, w in METHODS])[0]

    def client_name(self):
        self.client = self.client % 120 + 1
        return f"Cliente {self.client:03d}"

    def item_type(self, entry_type, category, override=None):
        if entry_type != "outflow":
            return None
        return override or self.category_types.get(category)

    def template(self, entry_type, description, category, amount, method, override=None):
        return {
            "description": description,
            "entry_type": entry_type,
            "items": [{"category_id": category, "amount": cents(amount),
                       "expense_type": self.item_type(entry_type, category, override)}],
            "payments": [{"payment_method": method, "amount": cents(amount)}],
        }

    def recurring(self, sid, entry_type, description, category, amount, method, start, frequency, interval=1,
                  end_date=None, count=None, ended_on=None, overdue=(), override=None):
        open_ended = end_date is None and count is None
        if ended_on:
            through = add_months(ended_on, HORIZON_MONTHS)
        elif open_ended:
            through = add_months(self.today, HORIZON_MONTHS)
        else:
            through = LAST_DATE
        dates = occurrence_dates(start, frequency, interval, end_date, count, through)
        occurrences = []
        for index, day in enumerate(dates):
            unpaid = day > self.today or day in overdue or (ended_on is not None and day > ended_on)
            group = self.add(entry_type, [(category, amount, override)], day, None if unpaid else day,
                             [(method, amount)], description=description, created_on=start,
                             deleted_by=OWNER if ended_on and day > ended_on else None)
            group["series"] = (sid, index)
            occurrences.append(group)
        self.series.append({
            "id": sid,
            "kind": "recurring",
            "template": self.template(entry_type, description, category, amount, method, override),
            "frequency": frequency,
            "interval": interval,
            "start": start,
            "end_date": end_date,
            "count": count,
            "generated_through": through if open_ended else dates[-1],
            "ended_on": ended_on,
            "created_by": OWNER,
        })
        return occurrences

    def installments(self, sid, entry_type, description, category, method, sale_date, parts, created_by=None,
                     status="approved"):
        created_by = created_by or OWNER
        total = sum(amount for _, amount in parts)
        for index, (day, amount) in enumerate(parts):
            paid = day <= self.today and (index == 0 or day < self.today - timedelta(days=15))
            group = self.add(entry_type, [(category, amount)], day, day if paid else None, [(method, amount)],
                             created_by=created_by, status=status, description=description, created_on=sale_date)
            group["series"] = (sid, index)
        self.series.append({
            "id": sid,
            "kind": "installments",
            "template": self.template(entry_type, description, category, total, method),
            "frequency": None,
            "interval": None,
            "start": sale_date,
            "end_date": None,
            "count": len(parts),
            "generated_through": None,
            "ended_on": None,
            "created_by": created_by,
        })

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

    def energy_bills(self, first):
        due = clamp_day(first, 10)
        amount = money(self.rng, 320, 560)
        paid_on = due if due <= self.today else None
        self.add("outflow", [(ENERGIA, amount)], due, paid_on, [("Boleto", amount)], description="Conta de luz")

    def recurring_series(self):
        today = self.today
        first = month_start(today, -MONTHS_BACK)
        self.recurring(RENT_SERIES, "outflow", "Aluguel", ALUGUEL, Decimal("3000.00"), "Pix",
                       clamp_day(first, 5), "month")
        salaries = self.recurring(SALARY_SERIES, "outflow", "Salários", SALARIOS, Decimal("5200.00"), "Transferência",
                                  clamp_day(first, 5), "month")
        bonus = next((g for g in salaries if g["competence"].month == 12 and g["competence"] > today), None)
        if bonus:
            bonus["edit"] = {"description": "Salários + 13º", "amount": Decimal("10400.00")}
        self.recurring(INTERNET_SERIES, "outflow", "Internet", INTERNET, Decimal("129.90"), "Boleto",
                       clamp_day(first, 15), "month")
        self.recurring(ACCOUNTANT_SERIES, "outflow", "Honorários do contador", CONTADOR, Decimal("650.00"), "Boleto",
                       clamp_day(first, 20), "month")
        friday = today - timedelta(weeks=26) + timedelta(days=(4 - today.weekday()) % 7)
        self.recurring(CLEANING_SERIES, "outflow", "Faxina semanal", LIMPEZA, Decimal("180.00"), "Pix",
                       friday, "week")
        self.recurring(PEST_SERIES, "outflow", "Dedetização", MANUTENCAO, Decimal("280.00"), "Pix",
                       today - timedelta(days=250), "month", interval=3, end_date=today + timedelta(days=300),
                       override="variable")
        self.recurring(PERMIT_SERIES, "outflow", "Alvará de funcionamento", IMPOSTOS, Decimal("890.00"), "Boleto",
                       today - timedelta(days=400), "year", count=4)
        self.recurring(WASTE_SERIES, "outflow", "Recolhimento de resíduos", LIMPEZA, Decimal("95.00"), "Pix",
                       today - timedelta(days=60), "day", interval=10, count=15)
        sublet_start = clamp_day(month_start(today, -8), 10)
        last_sublet = max(d for d in occurrence_dates(sublet_start, "month", 1, None, None, today))
        self.recurring(SUBLET_SERIES, "inflow", "Sublocação da sala", SUBLOCACAO, Decimal("900.00"), "Transferência",
                       sublet_start, "month", overdue={last_sublet})
        self.recurring(SOFTWARE_SERIES, "outflow", "Sistema de agendamento", SOFTWARE, Decimal("89.90"),
                       "Cartão de crédito", month_start(today, -12), "month", ended_on=today - timedelta(days=45))

    def installment_plans(self):
        today = self.today
        chair_sale = today - timedelta(days=95)
        self.installments(CHAIR_PLAN, "outflow", "Cadeira nova", EQUIPAMENTOS, "Cartão de crédito", chair_sale,
                          [(add_months(chair_sale, i + 1), Decimal("315.00")) for i in range(6)])
        bathroom = today - timedelta(days=20)
        self.installments(BATHROOM_PLAN, "outflow", "Reforma do banheiro", MANUTENCAO, "Boleto", bathroom,
                          [(bathroom, Decimal("2000.00")), (today + timedelta(days=9), Decimal("1350.00")),
                           (today + timedelta(days=39), Decimal("1350.00"))])
        package = today - timedelta(days=40)
        self.installments(PACKAGE_PLAN, "inflow", f"{self.client_name()} (pacote em 4x)", PACOTES, "Pix", package,
                          [(package + timedelta(days=30 * i), Decimal("225.00")) for i in range(4)])
        staff_sale = today - timedelta(days=1)
        self.installments(STAFF_PLAN, "outflow", "Compra de insumos em 3x", INSUMOS, "Cartão de crédito", staff_sale,
                          [(staff_sale + timedelta(days=30 * i), Decimal("210.50")) for i in range(3)],
                          created_by=STAFF, status="pending")

    def supplies(self, start, end):
        day = start + timedelta(days=(2 - start.weekday()) % 7)
        while day <= end:
            amount = money(self.rng, 180, 900)
            paid_on = day if day <= self.today else None
            self.add("outflow", [(INSUMOS, amount)], day, paid_on, [(self.method(), amount)], description="Compra de insumos")
            day += timedelta(days=7)

    def personal_spending(self, first):
        due = clamp_day(first, 10)
        if due <= self.today:
            amount = money(self.rng, 600, 900)
            self.add("outflow", [(CASA, amount)], due, due, [("Pix", amount)], description="Contas de casa")
        for _ in range(self.rng.randint(1, 2)):
            day = clamp_day(first, self.rng.randint(1, 28))
            if day > self.today:
                continue
            amount = money(self.rng, 40, 250)
            self.add("outflow", [(CONTA_PESSOAL, amount)], day, day, [(self.method(), amount)], description="Mercado de casa")

    def card_fees(self, first):
        due = clamp_day(first, 28)
        if due > self.today or due >= self.today - timedelta(days=FEES_ON_DAYS_AGO):
            return
        amount = money(self.rng, 90, 260)
        self.add("outflow", [(TAXAS, amount)], due, due, [("Pix", amount)], description="Taxas da maquininha")

    def exceptional(self):
        today = self.today
        for days_ago, category, amount, description, edit in [
            (400, EQUIPAMENTOS, Decimal("4800.00"), "Ar-condicionado novo", None),
            (260, MANUTENCAO, Decimal("850.00"), "Conserto do encanamento", None),
            (120, MANUTENCAO, Decimal("1200.00"), "Pintura", {"description": "Pintura da recepção",
                                                            "amount": Decimal("1250.00")}),
            (45, EQUIPAMENTOS, Decimal("2300.00"), "Computador da recepção", None),
        ]:
            day = today - timedelta(days=days_ago)
            self.add("outflow", [(category, amount)], day, day, [("Cartão de crédito", amount)], description=description,
                     edit=edit)
        day = today - timedelta(days=150)
        self.add("outflow", [(INSUMOS, Decimal("950.00"), "exceptional")], day, day, [("Pix", Decimal("950.00"))],
                 description="Insumos para o evento de aniversário")
        day = today - timedelta(days=75)
        self.add("outflow", [(INSUMOS, Decimal("1240.00")), (EQUIPAMENTOS, Decimal("680.00"))], day, day,
                 [("Pix", Decimal("1000.00")), ("Cartão de crédito", Decimal("920.00"))],
                 description="Compra no atacado")

    def deleted_categories(self):
        today = self.today
        for days_ago, amount in [(300, Decimal("180.00")), (240, Decimal("320.00")), (200, Decimal("145.50"))]:
            day = today - timedelta(days=days_ago)
            self.add("outflow", [(BRINDES, amount)], day, day, [("Pix", amount)], description="Brindes para clientes")
        for days_ago, amount in [(330, Decimal("1200.00")), (280, Decimal("900.00"))]:
            day = today - timedelta(days=days_ago)
            self.add("inflow", [(CONSULTORIA, amount)], day, day, [("Transferência", amount)],
                     description="Consultoria para outra empresa")

    def corrections(self):
        today = self.today
        day = today - timedelta(days=8)
        self.add("inflow", [(ATENDIMENTO, Decimal("150.00"))], day, day, [("Pix", Decimal("150.00"))],
                 created_by=STAFF, description=self.client_name(), edit={"amount": Decimal("170.00")})
        day = today - timedelta(days=12)
        self.add("outflow", [(INSUMOS, Decimal("340.00"))], day, day, [("Pix", Decimal("340.00"))],
                 description="Compra lançada em dobro", deleted_by=OWNER)
        day = today - timedelta(days=30)
        self.add("inflow", [(ATENDIMENTO, Decimal("200.00"))], day, day, [("Cartão de débito", Decimal("200.00"))],
                 description="Venda cancelada", deleted_by=OWNER)

    def open_items(self):
        today = self.today
        for days_ago, category, amount, description, edit in [
            (40, MANUTENCAO, Decimal("480.00"), "Conserto da porta", {"description": "Conserto da porta (em atraso)"}),
            (18, INSUMOS, Decimal("615.40"), "Insumos a prazo (em atraso)", None),
            (6, ENERGIA, Decimal("88.30"), "Taxa de religação (em atraso)", None),
        ]:
            self.add("outflow", [(category, amount)], today - timedelta(days=days_ago), None,
                     [("Boleto", amount)], description=description, edit=edit)
        for days_ago, category, amount in [(35, ATENDIMENTO, Decimal("240.00")), (21, PACOTES, Decimal("750.00")),
                                           (9, SERVICOS, Decimal("160.00"))]:
            self.add("inflow", [(category, amount)], today - timedelta(days=days_ago), None,
                     [("Pix", amount)], description=f"{self.client_name()} (fiado)")
        for days_ahead, category, amount in [(4, PACOTES, Decimal("890.00")), (12, ATENDIMENTO, Decimal("260.00")),
                                             (25, PACOTES, Decimal("650.00")), (48, PACOTES, Decimal("900.00"))]:
            self.add("inflow", [(category, amount)], today + timedelta(days=days_ahead), None,
                     [("Pix", amount)], description=f"{self.client_name()} (a receber)")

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
        day = today - timedelta(days=2)
        self.add("outflow", [(INSUMOS, Decimal("92.50"))], day, day, [("Pix", Decimal("92.50"))],
                 description="Insumos da semana")
        day = today - timedelta(days=1)
        self.add("inflow", [(ATENDIMENTO, Decimal("220.00"))], day, day, [("Pix", Decimal("220.00"))],
                 description="Cliente 121")
        self.add("inflow", [(ATENDIMENTO, Decimal("220.00"))], day, day, [("Pix", Decimal("220.00"))],
                 created_by=STAFF, status="pending", description="cliente 121 ")
        self.add("inflow", [(ATENDIMENTO, Decimal("180.00")), (VENDAS, Decimal("45.00"))], today, today,
                 [("Pix", Decimal("150.00")), ("Dinheiro", Decimal("75.00"))], created_by=STAFF, status="pending",
                 description="Atendimento com produto")
        self.add("inflow", [(SERVICOS, Decimal("160.00"))], today + timedelta(days=7), None,
                 [("Pix", Decimal("160.00"))], created_by=STAFF, status="pending",
                 description="Cliente paga na semana que vem")
        self.add("inflow", [(VENDAS, Decimal("45.00"))], today - timedelta(days=2), today - timedelta(days=2),
                 [("Dinheiro", Decimal("45.00"))], created_by=STAFF, status="pending",
                 description="Lançado por engano", deleted_by=STAFF)
        day = today - timedelta(days=3)
        self.add("inflow", [(VENDAS, Decimal("999.00"))], day, day, [("Pix", Decimal("999.00"))], created_by=STAFF,
                 status="rejected", description="Valor digitado errado")

    def build(self):
        first = month_start(self.today, -MONTHS_BACK)
        last_month = month_start(self.today, MONTHS_AHEAD)
        month = first
        while month <= last_month:
            self.energy_bills(month)
            self.personal_spending(month)
            self.card_fees(month)
            month = month_start(month, 1)
        self.sales(first, self.today)
        self.supplies(first, self.today)
        self.recurring_series()
        self.installment_plans()
        self.exceptional()
        self.deleted_categories()
        self.corrections()
        self.open_items()
        self.review_queue()
        return self.groups, self.series


def category_types(cursor):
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


def seed_categories(cursor):
    for category_id, name, direction, group, expense_type, _ in SEEDED_CATEGORIES:
        cursor.execute(
            """INSERT INTO financial_categories (id, business_id, name, direction, group_id, expense_type,
                 created_by_user_id, approval_status, approved_by_user_id, approved_at)
               VALUES (%s, %s, %s, %s, %s, %s, %s, 'approved', %s, now())
               ON CONFLICT DO NOTHING""",
            (category_id, BUSINESS, name, direction, find_or_create_group(cursor, group, direction), expense_type,
             OWNER, OWNER),
        )
    for name, direction in EMPTY_GROUPS:
        find_or_create_group(cursor, name, direction)
    deleted = [c[0] for c in SEEDED_CATEGORIES if c[5]]
    cursor.execute(
        """UPDATE financial_categories SET deleted_at = now(), deleted_by_user_id = %s, updated_by_user_id = %s
           WHERE id = ANY(%s::uuid[]) AND deleted_at IS NULL""",
        (OWNER, OWNER, deleted),
    )
    for name, direction in DELETED_GROUPS:
        cursor.execute(
            """UPDATE category_groups g SET deleted_at = now(), deleted_by_user_id = %s, updated_by_user_id = %s
               WHERE g.business_id = %s AND g.name = %s AND g.direction = %s AND g.deleted_at IS NULL
                 AND NOT EXISTS (SELECT 1 FROM financial_categories c
                                 WHERE c.group_id = g.id AND c.deleted_at IS NULL)""",
            (OWNER, OWNER, BUSINESS, name, direction),
        )


def created_at(rng, day):
    stamp = datetime.combine(day, time(rng.randint(8, 18), rng.randint(0, 59), rng.randint(0, 59)))
    return min(stamp, datetime.now())


def fees_on_stamp(today):
    return datetime.combine(today - timedelta(days=FEES_ON_DAYS_AGO), time(7, 0))


def card_fields(rng, group, method, amount, stamp, cards):
    if group["entry_type"] == "inflow" and cards["fees_on"] and stamp >= cards["fees_on"] and method in (CREDIT, DEBIT):
        table_id, _, debit_rate, credit_rates = FEE_TABLES[0] if rng.random() < 0.85 else FEE_TABLES[1]
        installments = None
        rate = debit_rate
        if method == CREDIT:
            installments = rng.choices([n for n, _ in INSTALLMENT_WEIGHTS], weights=[w for _, w in INSTALLMENT_WEIGHTS])[0]
            rate = Decimal(credit_rates[installments - 1])
        fee = (amount * rate / 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return installments, table_id, rate, fee, None
    if group["entry_type"] == "outflow" and method in cards["saved"] and rng.random() < 0.7:
        return None, None, None, None, cards["saved"][method]
    return None, None, None, None, None


def insert_groups(cursor, groups, types, cards):
    rng = random.Random(7)
    card_rng = random.Random(11)
    for group in groups:
        payment_method = group["payments"][0][0] if len(group["payments"]) == 1 else None
        description = group["description"] or "Lançamento"
        reviewed = group["status"] != "pending"
        stamp = created_at(rng, group["created_on"])
        for position, (category, amount, override) in enumerate(group["items"]):
            expense_type = (override or types.get(category)) if group["entry_type"] == "outflow" else None
            cursor.execute(
                """INSERT INTO ledger_entries (entry_group_id, business_id, category_id, description, amount, entry_type,
                     payment_method, competence_date, payment_date, source, approval_status, approved_by_user_id,
                     approved_at, created_by_user_id, expense_type, created_at, updated_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (group["id"], BUSINESS, category, description, amount, group["entry_type"], payment_method,
                 group["competence"], group["payment_date"], SOURCE, group["status"],
                 OWNER if reviewed else None, stamp if reviewed else None, group["created_by"],
                 expense_type, stamp + timedelta(microseconds=position), stamp + timedelta(microseconds=position)),
            )
        for method, amount in group["payments"]:
            installments, table_id, rate, fee, saved_card = card_fields(card_rng, group, method, amount, stamp, cards)
            cursor.execute(
                """INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount,
                     created_by_user_id, created_at, card_installments, card_fee_table_id, card_fee_rate,
                     card_fee_amount, saved_card_id)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (BUSINESS, group["id"], method, amount, group["created_by"], stamp, installments, table_id, rate, fee,
                 saved_card),
            )


def insert_series(cursor, series, groups):
    for item in series:
        stamp = datetime.combine(item["start"], time(9, 0))
        ended = item["ended_on"] is not None
        cursor.execute(
            """INSERT INTO entry_series (id, business_id, kind, template, frequency, interval_count, start_date,
                 end_date, occurrence_count, generated_through, ended_on, created_at, created_by_user_id,
                 updated_at, updated_by_user_id)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (item["id"], BUSINESS, item["kind"], json.dumps(item["template"], ensure_ascii=False), item["frequency"],
             item["interval"], item["start"], item["end_date"], item["count"], item["generated_through"],
             item["ended_on"], stamp, item["created_by"],
             datetime.combine(item["ended_on"], time(10, 0)) if ended else stamp, OWNER if ended else None),
        )
    for group in groups:
        if group["series"] is None:
            continue
        sid, index = group["series"]
        cursor.execute(
            """INSERT INTO entry_series_occurrences (business_id, series_id, occurrence_index, entry_group_id, edited)
               VALUES (%s, %s, %s, %s, %s)""",
            (BUSINESS, sid, index, group["id"], group["edit"] is not None),
        )


def apply_changes(cursor, groups):
    for group in groups:
        edit = group["edit"]
        if edit:
            cursor.execute("SELECT set_config('app.user_id', %s, true)", (OWNER,))
            amount = edit.get("amount")
            cursor.execute(
                """UPDATE ledger_entries SET description = coalesce(%s, description), amount = coalesce(%s, amount),
                     updated_by_user_id = %s, updated_at = now()
                   WHERE entry_group_id = %s""",
                (edit.get("description"), amount, OWNER, group["id"]),
            )
            if amount is not None:
                cursor.execute("UPDATE ledger_entry_payments SET amount = %s WHERE entry_group_id = %s",
                               (amount, group["id"]))
        if group["deleted_by"]:
            cursor.execute("SELECT set_config('app.user_id', %s, true)", (group["deleted_by"],))
            cursor.execute(
                """UPDATE ledger_entries SET deleted_at = now(), deleted_by_user_id = %s, updated_by_user_id = %s,
                     updated_at = now()
                   WHERE entry_group_id = %s""",
                (group["deleted_by"], group["deleted_by"], group["id"]),
            )
            cursor.execute(
                "UPDATE ledger_entry_payments SET deleted_at = now(), deleted_by_user_id = %s WHERE entry_group_id = %s",
                (group["deleted_by"], group["id"]),
            )
    cursor.execute("SELECT set_config('app.user_id', '', true)")


def seed_cards(cursor, today):
    cursor.execute("SELECT set_config('app.user_id', %s, true)", (OWNER,))
    saved = {}
    for card_id, nickname, bank, brand, kind, method in SAVED_CARDS:
        cursor.execute(
            """INSERT INTO saved_cards (id, business_id, nickname, bank, brand, kind, created_by_user_id)
               VALUES (%s, %s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING""",
            (card_id, BUSINESS, nickname, bank, brand, kind, OWNER),
        )
        if cursor.rowcount:
            saved[method] = card_id

    cursor.execute("SELECT count(*) FROM card_fee_settings WHERE business_id = %s", (BUSINESS,))
    if cursor.fetchone()[0] > 0:
        cursor.execute("SELECT set_config('app.user_id', '', true)")
        print("Card fees are already set up for this business; demo sales get no card fees.")
        return {"fees_on": None, "saved": saved}

    stamp = fees_on_stamp(today)
    for table_id, name, debit_rate, credit_rates in FEE_TABLES:
        cursor.execute(
            """INSERT INTO card_fee_tables (id, business_id, name, kind, debit_rate, created_at, created_by_user_id,
                 updated_at)
               VALUES (%s, %s, %s, 'full', %s, %s, %s, %s)""",
            (table_id, BUSINESS, name, debit_rate, stamp, OWNER, stamp),
        )
        for index, rate in enumerate(credit_rates):
            cursor.execute(
                """INSERT INTO card_fee_rates (business_id, table_id, installments, rate, created_at,
                     created_by_user_id, updated_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (BUSINESS, table_id, index + 1, rate, stamp, OWNER, stamp),
            )
    cursor.execute(
        """INSERT INTO card_fee_settings (business_id, mode, default_fee_table_id, created_at, created_by_user_id,
             updated_at)
           VALUES (%s, 'full', %s, %s, %s, %s)""",
        (BUSINESS, DEMO_FEE_TABLE_IDS[0], stamp, OWNER, stamp),
    )
    cursor.execute(
        """UPDATE card_fee_changes SET changed_at = %s
           WHERE business_id = %s AND changed_at = now() AND (subject = 'settings' OR table_id = ANY(%s::uuid[]))""",
        (stamp, BUSINESS, DEMO_FEE_TABLE_IDS),
    )
    cursor.execute("SELECT set_config('app.user_id', '', true)")
    return {"fees_on": stamp, "saved": saved}


def clear_cards(cursor):
    cursor.execute(
        """DELETE FROM saved_cards s WHERE s.id = ANY(%s::uuid[])
             AND NOT EXISTS (SELECT 1 FROM ledger_entry_payments p WHERE p.saved_card_id = s.id)""",
        (DEMO_SAVED_CARD_IDS,),
    )
    cursor.execute(
        """SELECT EXISTS (SELECT 1 FROM ledger_entry_payments WHERE card_fee_table_id = ANY(%s::uuid[]))""",
        (DEMO_FEE_TABLE_IDS,),
    )
    if cursor.fetchone()[0]:
        print("Demo fee tables are used by other sales and were kept.")
        return
    cursor.execute(
        "DELETE FROM card_fee_settings WHERE business_id = %s AND default_fee_table_id = ANY(%s::uuid[])",
        (BUSINESS, DEMO_FEE_TABLE_IDS),
    )
    if cursor.rowcount:
        cursor.execute("DELETE FROM card_fee_changes WHERE business_id = %s AND subject = 'settings'", (BUSINESS,))
    cursor.execute(
        """SELECT EXISTS (SELECT 1 FROM card_fee_settings WHERE default_fee_table_id = ANY(%s::uuid[]))""",
        (DEMO_FEE_TABLE_IDS,),
    )
    if cursor.fetchone()[0]:
        print("Demo fee tables are the default of the current card fee settings and were kept.")
        return
    cursor.execute("DELETE FROM card_fee_changes WHERE table_id = ANY(%s::uuid[])", (DEMO_FEE_TABLE_IDS,))
    cursor.execute("DELETE FROM card_fee_rates WHERE table_id = ANY(%s::uuid[])", (DEMO_FEE_TABLE_IDS,))
    cursor.execute("DELETE FROM card_fee_tables WHERE id = ANY(%s::uuid[])", (DEMO_FEE_TABLE_IDS,))


def seed(conn):
    cursor = conn.cursor()
    cursor.execute(
        """SELECT (SELECT count(*) FROM ledger_entries WHERE business_id = %s AND source = %s)
                + (SELECT count(*) FROM entry_series WHERE id = ANY(%s::uuid[]))""",
        (BUSINESS, SOURCE, DEMO_SERIES_IDS),
    )
    if cursor.fetchone()[0] > 0:
        print("Demo data is already there. Run `make demo-clear` (with the same BUSINESS) first to rebuild it.")
        return
    seed_categories(cursor)
    types = category_types(cursor)
    today = date.today()
    groups, series = Builder(today, types).build()
    cards = seed_cards(cursor, today)
    insert_groups(cursor, groups, types, cards)
    insert_series(cursor, series, groups)
    apply_changes(cursor, groups)
    conn.commit()

    live = [g for g in groups if g["deleted_by"] is None]
    open_past = sum(1 for g in live if g["payment_date"] is None and g["competence"] < today and g["status"] == "approved")
    open_future = sum(1 for g in live if g["payment_date"] is None and g["competence"] >= today)
    pending = sum(1 for g in live if g["status"] == "pending")
    print(f"Demo data seeded: {len(groups)} entries ({open_past} overdue, {open_future} open in the future, "
          f"{pending} waiting for review, {len(groups) - len(live)} deleted), "
          f"{sum(1 for s in series if s['kind'] == 'recurring')} recurring series, "
          f"{sum(1 for s in series if s['kind'] == 'installments')} installment plans, "
          f"{'card fees on since ' + str(cards['fees_on'].date()) if cards['fees_on'] else 'no card fees'}, "
          f"{len(cards['saved'])} saved cards.")


def clear(conn):
    cursor = conn.cursor()
    cursor.execute(
        """CREATE TEMP TABLE demo_groups ON COMMIT DROP AS
           SELECT entry_group_id FROM ledger_entries WHERE business_id = %s AND source = %s
           UNION
           SELECT entry_group_id FROM entry_series_occurrences WHERE business_id = %s AND series_id = ANY(%s::uuid[])""",
        (BUSINESS, SOURCE, BUSINESS, DEMO_SERIES_IDS),
    )
    cursor.execute("DELETE FROM ledger_entry_payments WHERE entry_group_id IN (SELECT entry_group_id FROM demo_groups)")
    cursor.execute(
        """DELETE FROM ledger_entry_history WHERE ledger_entry_id IN
             (SELECT id FROM ledger_entries WHERE entry_group_id IN (SELECT entry_group_id FROM demo_groups))"""
    )
    cursor.execute("DELETE FROM entry_series_occurrences WHERE business_id = %s AND series_id = ANY(%s::uuid[])",
                   (BUSINESS, DEMO_SERIES_IDS))
    cursor.execute("DELETE FROM ledger_entries WHERE entry_group_id IN (SELECT entry_group_id FROM demo_groups)")
    entries = cursor.rowcount
    cursor.execute("DELETE FROM entry_series WHERE id = ANY(%s::uuid[])", (DEMO_SERIES_IDS,))
    series = cursor.rowcount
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
    clear_cards(cursor)
    conn.commit()
    print(f"Demo data cleared: {entries} entry lines and {series} series removed; "
          "demo categories still used by other entries were kept.")


def main():
    parser = argparse.ArgumentParser(description="Seed or clear fake demo data for a demo business.")
    parser.add_argument("--clear", action="store_true", help="remove the demo data instead of adding it")
    parser.add_argument("--business", default=DEV_BUSINESS, help="demo business id; the local dev business by default")
    args = parser.parse_args()
    try:
        business = str(uuid.UUID(args.business))
    except ValueError:
        fail("the business id is not a valid id")
    conn = connect()
    try:
        with conn.cursor() as cursor:
            owner, staff = resolve_members(cursor, business)
        configure(business, owner, staff)
        clear(conn) if args.clear else seed(conn)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
