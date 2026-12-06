
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pathlib import Path
from database import (
    save_prediction,
    get_prediction_history,
    test_connection
)
from database import check_ssl
import pandas as pd
import numpy as np
import joblib
import json

app = FastAPI(
    title="ReturnScope API",
    version="1.0.0",
    description="Product Return and Cancellation Pattern Analysis"
)
@app.on_event("startup")
def verify_database_ssl():
    try:
        check_ssl()
    except Exception as e:
        print("SSL check failed:", str(e))

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "https://return-scope.vercel.app"
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

ARTIFACTS = Path(__file__).resolve().parent.parent / "artifacts"

bundle = joblib.load(
    ARTIFACTS / "cancellation_model.joblib"
)

cluster_bundle = joblib.load(
    ARTIFACTS / "customer_clusters.joblib"
)

model = bundle["model"]
features = bundle["features"]
threshold = float(bundle["threshold"])

cluster_model = cluster_bundle["model"]
cluster_scaler = cluster_bundle["scaler"]
cluster_features = cluster_bundle["features"]


class CustomerInput(BaseModel):

    PurchaseInvoices: int = Field(default=8, ge=1)
    PurchaseLines: int = Field(default=65, ge=1)
    TotalUnits: int = Field(default=250, ge=1)
    Spend: float = Field(default=850.0, gt=0)
    UniqueProducts: int = Field(default=25, ge=1)
    MeanPrice: float = Field(default=3.40, gt=0)
    RecencyDays: float = Field(default=10, ge=0, le=90)
    MeanBasketValue: float = Field(default=106.25, gt=0)
    PastCancellationInvoices: int = Field(default=2, ge=0)
    PastNegativeLines: int = Field(default=4, ge=0)
    PastCancellationFraction: float = Field(default=0.2, ge=0, le=1)
    MeanProductCancellationFraction: float = Field(default=0.05, ge=0, le=1)


def read_csv(filename):

    path = ARTIFACTS / filename

    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"{filename} not found"
        )

    return pd.read_csv(path)


def records(data):

    return json.loads(
        data.to_json(orient="records")
    )


@app.get("/")
def home():

    return {
        "project": "ReturnScope",
        "status": "Backend Running",
        "model": bundle["model_name"],
        "input_features": len(features),
        "threshold": threshold
    }


@app.get("/api/overview")
def overview():

    monthly = read_csv("monthly_patterns.csv")
    products = read_csv("product_patterns.csv")

    total_invoices = int(monthly["size"].sum())
    cancelled_invoices = int(monthly["sum"].sum())

    return {
        "total_transactions": 536641,
        "unique_customers": 4372,
        "unique_products": 4070,
        "total_invoices": total_invoices,
        "cancelled_invoices": cancelled_invoices,
        "cancellation_percentage": round(
            cancelled_invoices / max(total_invoices, 1) * 100, 2
        ),
        "total_sold_units": int(products["SaleUnits"].sum()),
        "total_cancelled_units": int(products["CancelledUnits"].sum()),
        "model": bundle["model_name"],
        "models_compared": 10,
        "customer_clusters": int(cluster_model.n_clusters),
        "metrics": bundle["metrics"]
    }


@app.post("/api/predict")
def predict(customer: CustomerInput):

    data = customer.model_dump()

    if not all(np.isfinite(v) for v in data.values()):
        raise HTTPException(
            status_code=422,
            detail="Input values must be finite numbers"
        )

    if data["UniqueProducts"] > data["PurchaseLines"]:
        raise HTTPException(
            status_code=422,
            detail="Unique products cannot exceed purchase lines"
        )

    if data["PurchaseInvoices"] > data["PurchaseLines"]:
        raise HTTPException(
            status_code=422,
            detail="Purchase invoices cannot exceed purchase lines"
        )

    data["MeanBasketValue"] = (
        data["Spend"] / data["PurchaseInvoices"]
    )

    data["PastCancellationFraction"] = (
        data["PastCancellationInvoices"] /
        (
            data["PurchaseInvoices"] +
            data["PastCancellationInvoices"]
        )
    )

    sample = pd.DataFrame([data])[features]

    score = float(
        model.predict_proba(sample)[0][1]
    )

    prediction = int(score >= threshold)

    cluster_input = pd.DataFrame(
        [data]
    )[cluster_features]

    scaled = cluster_scaler.transform(
        np.log1p(cluster_input)
    )

    cluster = int(
        cluster_model.predict(scaled)[0]
    )

    if prediction == 1:
        risk = "Elevated Risk"
        recommendation = (
            "Review customer cancellation history "
            "and monitor future transactions."
        )
    else:
        risk = "Lower Risk"
        recommendation = (
            "Continue regular transaction monitoring."
        )

        result = {
        "model": bundle["model_name"],
        "prediction": prediction,
        "risk_level": risk,
        "risk_score": round(score * 100, 2),
        "threshold": round(threshold * 100, 2),
        "customer_cluster": cluster,
        "recommendation": recommendation,
        "input_data": data,
        "note": "Risk score is not a calibrated probability. Prediction concerns observed cancellation activity in the next 30 days."
    }

    try:
        prediction_id = save_prediction(data, result)

        result["prediction_id"] = prediction_id
        result["database_saved"] = True

    except Exception as e:
        print("Database Error:", e)

        result["prediction_id"] = None
        result["database_saved"] = False

    return result


@app.get("/api/products")
def products(limit: int = 20):

    df = read_csv("product_patterns.csv")

    df = df[df["Lines"] >= 50]

    df = df.sort_values(
        "CancellationLineFraction",
        ascending=False
    )

    return records(
        df.head(max(1, min(limit, 1000)))
    )


@app.get("/api/monthly")
def monthly():

    df = read_csv("monthly_patterns.csv")

    return records(df)


@app.get("/api/countries")
def countries():

    df = read_csv("country_patterns.csv")

    return records(df)


@app.get("/api/clusters")
def clusters():

    df = read_csv("cluster_profiles.csv")

    return records(df)


@app.get("/api/models")
def models():

    df = read_csv("model_comparison.csv")

    return records(df)


@app.get("/api/metrics")
def metrics():

    return {
        "model": bundle["model_name"],
        "threshold": threshold,
        "metrics": bundle["metrics"],
        "baseline_accuracy": 0.89570685
    }


@app.get("/api/features")
def feature_importance():

    df = read_csv("feature_importance.csv")

    return records(df)


@app.get("/api/sample")
def sample():

    return CustomerInput().model_dump()


@app.get("/api/health")
def health():

    try:
        db_status = (
            "Connected"
            if test_connection()
            else "Disconnected"
        )

    except Exception:
        db_status = "Disconnected"

    return {
        "backend": "Connected",
        "classification_model": "Loaded",
        "clustering_model": "Loaded",
        "database": db_status,
        "status": (
            "Healthy"
            if db_status == "Connected"
            else "Degraded"
        )
    }
@app.get("/api/history")
def prediction_history():

    try:
        return get_prediction_history()

    except Exception as e:
        print("Database Error:", e)

        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve prediction history"
        )