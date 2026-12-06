
import mysql.connector
from dotenv import load_dotenv
from pathlib import Path
import os

load_dotenv(Path(__file__).resolve().parent / ".env")


def get_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME"),
        connection_timeout=5,
        ssl_disabled=False
    )


def test_connection():
    conn = get_connection()

    try:
        return conn.is_connected()
    finally:
        conn.close()


def save_prediction(data, result):

    conn = get_connection()
    cursor = conn.cursor()

    query = """
        INSERT INTO prediction_history (
            purchase_invoices,
            purchase_lines,
            total_units,
            spend,
            unique_products,
            mean_price,
            recency_days,
            mean_basket_value,
            past_cancellation_invoices,
            past_negative_lines,
            past_cancellation_fraction,
            mean_product_cancellation_fraction,
            model_name,
            prediction,
            risk_score,
            risk_level,
            threshold,
            customer_cluster,
            recommendation
        )
        VALUES (
            %s, %s, %s, %s, %s,
            %s, %s, %s, %s, %s,
            %s, %s, %s, %s, %s,
            %s, %s, %s, %s
        )
    """

    values = (
        data["PurchaseInvoices"],
        data["PurchaseLines"],
        data["TotalUnits"],
        data["Spend"],
        data["UniqueProducts"],
        data["MeanPrice"],
        data["RecencyDays"],
        data["MeanBasketValue"],
        data["PastCancellationInvoices"],
        data["PastNegativeLines"],
        data["PastCancellationFraction"],
        data["MeanProductCancellationFraction"],
        result["model"],
        result["prediction"],
        result["risk_score"],
        result["risk_level"],
        result["threshold"],
        result["customer_cluster"],
        result["recommendation"]
    )

    try:
        cursor.execute(query, values)
        conn.commit()
        return cursor.lastrowid

    except Exception:
        conn.rollback()
        raise

    finally:
        cursor.close()
        conn.close()


def get_prediction_history():

    conn = get_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT *
            FROM prediction_history
            ORDER BY id DESC
            LIMIT 100
        """)

        return cursor.fetchall()

    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    if test_connection():
        print("MySQL Connected Successfully!")
def check_ssl():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SHOW SESSION STATUS LIKE 'Ssl_cipher'")
    result = cursor.fetchone()
    print("SSL Status:", result)
    cursor.close()
    conn.close()