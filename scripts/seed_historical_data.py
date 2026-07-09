import os
import psycopg2
from datetime import date, timedelta

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASS = os.environ.get("DB_PASS", "postgres")
DB_NAME = os.environ.get("DB_NAME", "postgres")

def main():
    max_retries = 10
    conn = None
    for i in range(max_retries):
        try:
            conn = psycopg2.connect(
                host=DB_HOST,
                port=DB_PORT,
                user=DB_USER,
                password=DB_PASS,
                dbname=DB_NAME
            )
            break
        except psycopg2.OperationalError as e:
            import time
            print(f"Database initializing, waiting for connection... ({i+1}/{max_retries})")
            time.sleep(2)
            
    if not conn:
        print("Fatal: Could not connect to the database after waiting.")
        return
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

    ledgers = [
        ('Consulta Checkup', 150.00, 'inflow', 'Pix', date(2026, 1, 10), date(2026, 1, 10), '44444444-4444-4444-4444-444444444444'),
        ('Compra de Vacina X', 500.00, 'outflow', 'Cartão Crédito', date(2026, 1, 15), date(2026, 2, 15), '22222222-2222-2222-2222-222222222222'),
        ('Aluguel Clínica', 3000.00, 'outflow', 'Pix', date(2026, 1, 5), date(2026, 1, 5), '55555555-5555-5555-5555-555555555555'),
        ('Vacina V10', 120.00, 'inflow', 'Débito', date(2026, 2, 5), date(2026, 2, 5), '11111111-1111-1111-1111-111111111111'),
        ('Salários Fev', 5000.00, 'outflow', 'TED', date(2026, 2, 28), date(2026, 3, 5), '33333333-3333-3333-3333-333333333333'),
        ('Consulta Especialista', 250.00, 'inflow', 'Cartão Crédito', date(2026, 3, 10), date(2026, 4, 10), '44444444-4444-4444-4444-444444444444'),
        ('Medicamento Y', 300.00, 'outflow', 'Pix', date(2026, 3, 15), date(2026, 3, 15), '22222222-2222-2222-2222-222222222222'),
        ('Aluguel Clínica', 3000.00, 'outflow', 'Pix', date(2026, 4, 5), date(2026, 4, 5), '55555555-5555-5555-5555-555555555555'),
        ('Consulta Checkup', 150.00, 'inflow', 'Dinheiro', date(2026, 4, 20), date(2026, 4, 20), '44444444-4444-4444-4444-444444444444'),
        ('Vacina Antirrábica', 80.00, 'inflow', 'Pix', date(2026, 5, 12), date(2026, 5, 12), '11111111-1111-1111-1111-111111111111'),
        ('Salários Maio', 5000.00, 'outflow', 'TED', date(2026, 5, 30), date(2026, 6, 5), '33333333-3333-3333-3333-333333333333'),
        ('Compra de Vacina Z', 600.00, 'outflow', 'Cartão Crédito', date(2026, 6, 10), date(2026, 7, 10), '22222222-2222-2222-2222-222222222222'),
        ('Consulta Checkup', 150.00, 'inflow', 'Débito', date(2026, 6, 25), date(2026, 6, 25), '44444444-4444-4444-4444-444444444444'),
        ('Aluguel Clínica', 3000.00, 'outflow', 'Pix', date(2026, 7, 5), date(2026, 7, 5), '55555555-5555-5555-5555-555555555555'),
        ('Vacina V10', 120.00, 'inflow', 'Pix', date(2026, 8, 8), date(2026, 8, 8), '11111111-1111-1111-1111-111111111111'),
        ('Consulta Especialista', 250.00, 'inflow', 'Cartão Crédito', date(2026, 9, 14), date(2026, 10, 14), '44444444-4444-4444-4444-444444444444'),
        ('Salários Set', 5000.00, 'outflow', 'TED', date(2026, 9, 30), date(2026, 10, 5), '33333333-3333-3333-3333-333333333333'),
        ('Aluguel Clínica', 3000.00, 'outflow', 'Pix', date(2026, 10, 5), date(2026, 10, 5), '55555555-5555-5555-5555-555555555555'),
        ('Consulta Checkup', 150.00, 'inflow', 'Pix', date(2026, 11, 22), date(2026, 11, 22), '44444444-4444-4444-4444-444444444444'),
        ('Vacina Antirrábica', 80.00, 'inflow', 'Dinheiro', date(2026, 12, 10), date(2026, 12, 10), '11111111-1111-1111-1111-111111111111'),
        ('Medicamento X', 300.00, 'outflow', 'Cartão Crédito', date(2026, 12, 15), date(2027, 1, 15), '22222222-2222-2222-2222-222222222222'),
    ]

    for desc, amount, entry_type, method, comp_date, pay_date, cat_id in ledgers:
        cursor.execute("""
            INSERT INTO ledger_entries (
                business_id, category_id, description, amount, entry_type, payment_method, 
                competence_date, payment_date, approval_status, created_by_user_id
            ) 
            SELECT '00000000-0000-0000-0000-000000000001', %s, %s, %s, %s, %s, %s, %s, 'approved', '22222222-bbbb-2222-bbbb-222222222222'
            WHERE NOT EXISTS (
                SELECT 1 FROM ledger_entries
                WHERE business_id = '00000000-0000-0000-0000-000000000001'
                  AND category_id = %s
                  AND description = %s
                  AND amount = %s
                  AND entry_type = %s
                  AND competence_date = %s
            );
        """, (
            cat_id, desc, amount, entry_type, method, comp_date, pay_date,
            cat_id, desc, amount, entry_type, comp_date
        ))

    print("Historical mock data successfully seeded!")

    cursor.close()
    conn.close()

if __name__ == "__main__":
    main()
