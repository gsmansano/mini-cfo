import os
import psycopg2
from datetime import date, timedelta

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASS = os.environ.get("DB_PASS", "postgres")
DB_NAME = os.environ.get("DB_NAME", "postgres")

def main():
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASS,
        dbname=DB_NAME
    )
    conn.autocommit = True
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO businesses (id, name) 
        VALUES ('00000000-0000-0000-0000-000000000001', 'Mock Vet Clinic')
        ON CONFLICT DO NOTHING;
    """)
    
    users = [
        ('11111111-aaaa-1111-aaaa-111111111111', 'geovane@email.com', 'Geovane (Admin)', 'admin'),
        ('22222222-bbbb-2222-bbbb-222222222222', 'manager@vetclinic.com', 'Manager (Owner)', 'owner'),
        ('33333333-cccc-3333-cccc-333333333333', 'staff@vetclinic.com', 'Staff Member', 'staff')
    ]

    for uid, email, name, role in users:
        cursor.execute("""
            INSERT INTO users (id, email, full_name) 
            VALUES (%s, %s, %s)
            ON CONFLICT (email) DO NOTHING;
        """, (uid, email, name))

        cursor.execute("""
            INSERT INTO memberships (user_id, business_id, role)
            VALUES (%s, '00000000-0000-0000-0000-000000000001', %s)
            ON CONFLICT DO NOTHING;
        """, (uid, role))

    categories = [
        ('11111111-1111-1111-1111-111111111111', 'Vacinas', 'inflow', 'Faturamento'),
        ('22222222-2222-2222-2222-222222222222', 'Medicamentos', 'outflow', 'Custos Variáveis'),
        ('33333333-3333-3333-3333-333333333333', 'Salários', 'outflow', 'Despesas Fixas'),
        ('44444444-4444-4444-4444-444444444444', 'Consultas', 'inflow', 'Faturamento'),
        ('55555555-5555-5555-5555-555555555555', 'Aluguel', 'outflow', 'Despesas Fixas')
    ]
    for cat_id, name, direction, macro_group in categories:
        cursor.execute("""
            INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id)
            VALUES (%s, '00000000-0000-0000-0000-000000000001', %s, %s, %s, '11111111-aaaa-1111-aaaa-111111111111')
            ON CONFLICT DO NOTHING;
        """, (cat_id, name, direction, macro_group))

    today = date.today()
    ledgers = [
        ('Consulta Checkup', 150.00, 'inflow', 'Pix', today, today, '44444444-4444-4444-4444-444444444444'),
        ('Compra de Vacina X', 500.00, 'outflow', 'Cartão Crédito', today - timedelta(days=2), today + timedelta(days=28), '22222222-2222-2222-2222-222222222222'),
        ('Aluguel Clínica', 3000.00, 'outflow', 'Pix', today - timedelta(days=5), today - timedelta(days=5), '55555555-5555-5555-5555-555555555555')
    ]

    for desc, amount, entry_type, method, comp_date, pay_date, cat_id in ledgers:
        cursor.execute("""
            INSERT INTO ledger_entries (
                business_id, category_id, description, amount, entry_type, payment_method, 
                competence_date, payment_date, approval_status, created_by_user_id
            ) VALUES (
                '00000000-0000-0000-0000-000000000001', %s, %s, %s, %s, %s, %s, %s, 'approved', '22222222-bbbb-2222-bbbb-222222222222'
            )
        """, (cat_id, desc, amount, entry_type, method, comp_date, pay_date))

    print("Historical mock data successfully seeded!")

    cursor.close()
    conn.close()

if __name__ == "__main__":
    main()
