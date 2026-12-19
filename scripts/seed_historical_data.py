import os
import psycopg2
from passwords import hash_password
from datetime import date, timedelta

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASS = os.environ.get("DB_PASSWORD", "postgres")
DB_NAME = os.environ.get("DB_NAME", "postgres")
DB_APP_PASSWORD = os.environ.get("DB_APP_PASSWORD", "app_local")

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

    cursor.execute("ALTER ROLE app_user LOGIN PASSWORD %s;", (DB_APP_PASSWORD,))

    cursor.execute("""
        INSERT INTO businesses (id, name, is_demo)
        VALUES ('00000000-0000-0000-0000-000000000001', 'Mock Business', true)
        ON CONFLICT DO NOTHING;
    """)
    
    users = [
        ('11111111-aaaa-1111-aaaa-111111111111', 'dev@example.com', 'Developer (Owner)', 'owner', 'dev'),
        ('22222222-bbbb-2222-bbbb-222222222222', 'owner@example.com', 'Manager (Owner)', 'owner', 'dono'),
        ('33333333-cccc-3333-cccc-333333333333', 'staff@example.com', 'Staff Member', 'staff', 'equipe')
    ]

    for uid, email, name, role, username in users:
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

        cursor.execute("""
            INSERT INTO user_credentials (user_id, username, password_hash)
            VALUES (%s, %s, %s)
            ON CONFLICT DO NOTHING;
        """, (uid, username, hash_password(f"{username}-local")))

    groups = [
        ('aaaaaaaa-0000-4000-8000-000000000001', 'Faturamento', 'inflow'),
        ('aaaaaaaa-0000-4000-8000-000000000002', 'Custos Variáveis', 'outflow'),
        ('aaaaaaaa-0000-4000-8000-000000000003', 'Despesas Fixas', 'outflow'),
        ('aaaaaaaa-0000-4000-8000-000000000004', 'Pessoal', 'outflow'),
    ]
    for group_id, name, direction in groups:
        cursor.execute("""
            INSERT INTO category_groups (id, business_id, name, direction, created_by_user_id)
            VALUES (%s, '00000000-0000-0000-0000-000000000001', %s, %s, '11111111-aaaa-1111-aaaa-111111111111')
            ON CONFLICT DO NOTHING;
        """, (group_id, name, direction))

    categories = [
        ('11111111-1111-1111-1111-111111111111', 'Vendas', 'inflow', 'aaaaaaaa-0000-4000-8000-000000000001', None),
        ('22222222-2222-2222-2222-222222222222', 'Insumos', 'outflow', 'aaaaaaaa-0000-4000-8000-000000000002', 'variable'),
        ('33333333-3333-3333-3333-333333333333', 'Salários', 'outflow', 'aaaaaaaa-0000-4000-8000-000000000003', 'fixed'),
        ('44444444-4444-4444-4444-444444444444', 'Serviços', 'inflow', 'aaaaaaaa-0000-4000-8000-000000000001', None),
        ('55555555-5555-5555-5555-555555555555', 'Aluguel', 'outflow', 'aaaaaaaa-0000-4000-8000-000000000003', 'fixed')
    ]
    for cat_id, name, direction, group_id, expense_type in categories:
        cursor.execute("""
            INSERT INTO financial_categories (
                id, business_id, name, direction, group_id, expense_type, created_by_user_id,
                approval_status, approved_by_user_id, approved_at
            )
            VALUES (
                %s, '00000000-0000-0000-0000-000000000001', %s, %s, %s, %s, '11111111-aaaa-1111-aaaa-111111111111',
                'approved', '22222222-bbbb-2222-bbbb-222222222222', NOW()
            )
            ON CONFLICT DO NOTHING;
        """, (cat_id, name, direction, group_id, expense_type))

    ledgers = [
        ('Serviço Básico', 150.00, 'inflow', 'Pix', date(2026, 1, 10), date(2026, 1, 10), '44444444-4444-4444-4444-444444444444'),
        ('Compra de Insumo X', 500.00, 'outflow', 'Cartão de crédito', date(2026, 1, 15), date(2026, 2, 15), '22222222-2222-2222-2222-222222222222'),
        ('Aluguel', 3000.00, 'outflow', 'Pix', date(2026, 1, 5), date(2026, 1, 5), '55555555-5555-5555-5555-555555555555'),
        ('Venda Produto A', 120.00, 'inflow', 'Cartão de débito', date(2026, 2, 5), date(2026, 2, 5), '11111111-1111-1111-1111-111111111111'),
        ('Salários Fev', 5000.00, 'outflow', 'Transferência', date(2026, 2, 28), date(2026, 3, 5), '33333333-3333-3333-3333-333333333333'),
        ('Serviço Completo', 250.00, 'inflow', 'Cartão de crédito', date(2026, 3, 10), date(2026, 4, 10), '44444444-4444-4444-4444-444444444444'),
        ('Insumo Y', 300.00, 'outflow', 'Pix', date(2026, 3, 15), date(2026, 3, 15), '22222222-2222-2222-2222-222222222222'),
        ('Aluguel', 3000.00, 'outflow', 'Pix', date(2026, 4, 5), date(2026, 4, 5), '55555555-5555-5555-5555-555555555555'),
        ('Serviço Básico', 150.00, 'inflow', 'Dinheiro', date(2026, 4, 20), date(2026, 4, 20), '44444444-4444-4444-4444-444444444444'),
        ('Venda Produto B', 80.00, 'inflow', 'Pix', date(2026, 5, 12), date(2026, 5, 12), '11111111-1111-1111-1111-111111111111'),
        ('Salários Maio', 5000.00, 'outflow', 'Transferência', date(2026, 5, 30), date(2026, 6, 5), '33333333-3333-3333-3333-333333333333'),
        ('Compra de Insumo Z', 600.00, 'outflow', 'Cartão de crédito', date(2026, 6, 10), date(2026, 7, 10), '22222222-2222-2222-2222-222222222222'),
        ('Serviço Básico', 150.00, 'inflow', 'Cartão de débito', date(2026, 6, 25), date(2026, 6, 25), '44444444-4444-4444-4444-444444444444'),
        ('Aluguel', 3000.00, 'outflow', 'Pix', date(2026, 7, 5), date(2026, 7, 5), '55555555-5555-5555-5555-555555555555'),
        ('Venda Produto A', 120.00, 'inflow', 'Pix', date(2026, 8, 8), date(2026, 8, 8), '11111111-1111-1111-1111-111111111111'),
        ('Serviço Completo', 250.00, 'inflow', 'Cartão de crédito', date(2026, 9, 14), date(2026, 10, 14), '44444444-4444-4444-4444-444444444444'),
        ('Salários Set', 5000.00, 'outflow', 'Transferência', date(2026, 9, 30), date(2026, 10, 5), '33333333-3333-3333-3333-333333333333'),
        ('Aluguel', 3000.00, 'outflow', 'Pix', date(2026, 10, 5), date(2026, 10, 5), '55555555-5555-5555-5555-555555555555'),
        ('Serviço Básico', 150.00, 'inflow', 'Pix', date(2026, 11, 22), date(2026, 11, 22), '44444444-4444-4444-4444-444444444444'),
        ('Venda Produto B', 80.00, 'inflow', 'Dinheiro', date(2026, 12, 10), date(2026, 12, 10), '11111111-1111-1111-1111-111111111111'),
        ('Insumo X', 300.00, 'outflow', 'Cartão de crédito', date(2026, 12, 15), date(2027, 1, 15), '22222222-2222-2222-2222-222222222222'),
    ]

    for desc, amount, entry_type, method, comp_date, pay_date, cat_id in ledgers:
        cursor.execute("""
            INSERT INTO ledger_entries (
                business_id, category_id, description, amount, entry_type, payment_method, 
                competence_date, payment_date, approval_status, created_by_user_id, expense_type
            ) 
            SELECT '00000000-0000-0000-0000-000000000001', %s, %s, %s, %s, %s, %s, %s, 'approved', '22222222-bbbb-2222-bbbb-222222222222',
                (SELECT fc.expense_type FROM financial_categories fc WHERE fc.id = %s)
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
            cat_id, desc, amount, entry_type, method, comp_date, pay_date, cat_id,
            cat_id, desc, amount, entry_type, comp_date
        ))

    cursor.execute("""
        INSERT INTO ledger_entry_payments (
            business_id, entry_group_id, payment_method, amount, created_by_user_id
        )
        SELECT le.business_id, le.entry_group_id, le.payment_method, le.amount, le.created_by_user_id
        FROM ledger_entries le
        WHERE le.business_id = '00000000-0000-0000-0000-000000000001'
          AND le.deleted_at IS NULL
          AND le.payment_method IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM ledger_entry_payments p
              WHERE p.business_id = le.business_id AND p.entry_group_id = le.entry_group_id
          );
    """)

    print("Historical mock data successfully seeded!")

    cursor.close()
    conn.close()

if __name__ == "__main__":
    main()
