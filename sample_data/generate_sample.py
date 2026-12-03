"""
generate_sample.py
Generates realistic synthetic sales data for BusinessPulse AI demo.
Run: python sample_data/generate_sample.py
"""
import random
import os
from datetime import date, timedelta
import pandas as pd
import numpy as np

random.seed(42)
np.random.seed(42)

PRODUCTS = {
    "Electronics": [
        ("Wireless Headphones", 89.99, 42.00),
        ("Bluetooth Speaker", 59.99, 25.00),
        ("USB-C Hub", 39.99, 15.00),
        ("Smart Watch", 199.99, 85.00),
        ("Laptop Stand", 49.99, 18.00),
        ("Mechanical Keyboard", 129.99, 55.00),
        ("Webcam HD", 79.99, 32.00),
        ("LED Desk Lamp", 34.99, 12.00),
    ],
    "Clothing": [
        ("Casual T-Shirt", 24.99, 8.00),
        ("Slim Fit Jeans", 59.99, 22.00),
        ("Hoodie Sweatshirt", 49.99, 18.00),
        ("Running Shoes", 89.99, 35.00),
        ("Winter Jacket", 149.99, 60.00),
        ("Polo Shirt", 34.99, 12.00),
        ("Sports Socks (3-pack)", 14.99, 4.00),
    ],
    "Home & Garden": [
        ("Scented Candle Set", 29.99, 10.00),
        ("Kitchen Knife Set", 79.99, 30.00),
        ("Throw Pillow", 19.99, 7.00),
        ("Plant Pot (Set of 3)", 39.99, 14.00),
        ("Coffee Maker", 89.99, 38.00),
        ("Air Purifier", 149.99, 65.00),
        ("Bamboo Cutting Board", 24.99, 8.00),
    ],
    "Books & Stationery": [
        ("Business Strategy Book", 19.99, 5.00),
        ("Notebook Bundle", 14.99, 4.00),
        ("Planner 2024", 24.99, 8.00),
        ("Pen Set Premium", 29.99, 10.00),
        ("Sticky Notes Pack", 9.99, 2.50),
    ],
    "Health & Beauty": [
        ("Vitamin C Serum", 34.99, 12.00),
        ("Protein Powder 1kg", 44.99, 18.00),
        ("Yoga Mat", 39.99, 14.00),
        ("Electric Toothbrush", 69.99, 28.00),
        ("Hair Dryer", 54.99, 22.00),
        ("Face Moisturiser", 29.99, 10.00),
    ],
}

CUSTOMERS = [
    ("CUST001", "Alice Johnson"),
    ("CUST002", "Bob Martinez"),
    ("CUST003", "Carol Williams"),
    ("CUST004", "David Brown"),
    ("CUST005", "Emma Davis"),
    ("CUST006", "Frank Wilson"),
    ("CUST007", "Grace Taylor"),
    ("CUST008", "Henry Anderson"),
    ("CUST009", "Isla Thomas"),
    ("CUST010", "James Jackson"),
    ("CUST011", "Karen White"),
    ("CUST012", "Liam Harris"),
    ("CUST013", "Mia Martin"),
    ("CUST014", "Noah Garcia"),
    ("CUST015", "Olivia Lee"),
    ("CUST016", "Paul Walker"),
    ("CUST017", "Quinn Hall"),
    ("CUST018", "Rachel Allen"),
    ("CUST019", "Sam Young"),
    ("CUST020", "Tina King"),
    ("CUST021", "Uma Scott"),
    ("CUST022", "Victor Green"),
    ("CUST023", "Wendy Baker"),
    ("CUST024", "Xavier Nelson"),
    ("CUST025", "Yara Carter"),
]

REGIONS = ["North", "South", "East", "West", "Central"]
PAYMENT_METHODS = ["Credit Card", "PayPal", "Debit Card", "Bank Transfer", "Cash"]

START_DATE = date(2023, 1, 1)
END_DATE = date(2024, 6, 30)


def random_date(start: date, end: date) -> date:
    delta = (end - start).days
    return start + timedelta(days=random.randint(0, delta))


def generate_records(n: int = 800) -> list[dict]:
    records = []
    order_counter = 1000

    # Simulate seasonal trends: Q4 higher, Q1 lower
    def seasonal_multiplier(d: date) -> float:
        month = d.month
        if month in (11, 12):
            return 1.5
        if month in (6, 7, 8):
            return 1.2
        if month in (1, 2):
            return 0.8
        return 1.0

    for _ in range(n):
        order_date = random_date(START_DATE, END_DATE)
        order_id = f"ORD-{order_counter:05d}"
        order_counter += 1

        category = random.choice(list(PRODUCTS.keys()))
        product_name, base_price, base_cost = random.choice(PRODUCTS[category])

        # Add some price variation
        unit_price = round(base_price * random.uniform(0.9, 1.15), 2)
        cost = round(base_cost * random.uniform(0.95, 1.05), 2)

        # Quantity: mostly 1-3, sometimes higher
        qty_weights = [0.5, 0.25, 0.15, 0.06, 0.04]
        quantity = random.choices([1, 2, 3, 4, 5], weights=qty_weights)[0]

        revenue = round(unit_price * quantity * seasonal_multiplier(order_date), 2)
        total_cost = round(cost * quantity, 2)
        profit = round(revenue - total_cost, 2)

        # Occasionally introduce negative profit (loss leader / discount)
        if random.random() < 0.03:
            profit = round(-random.uniform(1, 20), 2)

        customer_id, customer_name = random.choice(CUSTOMERS)
        region = random.choice(REGIONS)

        # Bias regions: some products sell better in certain regions
        if category == "Electronics" and random.random() < 0.4:
            region = "West"
        elif category == "Clothing" and random.random() < 0.35:
            region = "East"

        payment_method = random.choice(PAYMENT_METHODS)

        records.append({
            "Order ID": order_id,
            "Order Date": order_date.strftime("%Y-%m-%d"),
            "Product Name": product_name,
            "Product Category": category,
            "Quantity": quantity,
            "Unit Price": unit_price,
            "Total Sales": revenue,
            "Cost": total_cost,
            "Profit": profit,
            "Customer ID": customer_id,
            "Customer Name": customer_name,
            "Region": region,
            "Payment Method": payment_method,
        })

    return records


if __name__ == "__main__":
    records = generate_records(800)
    df = pd.DataFrame(records)

    # Sort by date for realism
    df["Order Date"] = pd.to_datetime(df["Order Date"])
    df = df.sort_values("Order Date").reset_index(drop=True)
    df["Order Date"] = df["Order Date"].dt.strftime("%Y-%m-%d")

    out_dir = os.path.dirname(os.path.abspath(__file__))

    csv_path = os.path.join(out_dir, "sample_sales.csv")
    xlsx_path = os.path.join(out_dir, "sample_sales.xlsx")

    df.to_csv(csv_path, index=False)
    df.to_excel(xlsx_path, index=False, engine="openpyxl")

    print(f"Generated {len(df)} records")
    print(f"CSV:  {csv_path}")
    print(f"XLSX: {xlsx_path}")
    print(f"\nRevenue total: ${df['Total Sales'].sum():,.2f}")
    print(f"Profit total:  ${df['Profit'].sum():,.2f}")
    print(f"Date range:    {df['Order Date'].min()} to {df['Order Date'].max()}")
    print(f"Categories:    {df['Product Category'].nunique()}")
    print(f"Products:      {df['Product Name'].nunique()}")
    print(f"Customers:     {df['Customer Name'].nunique()}")
    print(f"Regions:       {df['Region'].nunique()}")
