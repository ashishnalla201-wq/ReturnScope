# ReturnScope — Retail Cancellation Risk Prediction

## Project Overview

ReturnScope is a machine learning-based retail analytics and customer cancellation risk assessment system. It analyzes historical customer purchasing behavior, identifies cancellation patterns, and predicts observed cancellation activity within the next 30 days.

The application integrates machine learning, data visualization, customer segmentation, and cloud-based database storage into a single interactive dashboard.

## Live Application

- **Website:** https://return-scope.vercel.app
- **Backend API:** https://returnscope-backend.onrender.com
- **API Documentation:** https://returnscope-backend.onrender.com/docs

## Key Features

- Interactive retail analytics dashboard
- Customer cancellation risk prediction
- Product-wise cancellation analysis
- Monthly cancellation trends
- Country-wise cancellation patterns
- Customer segmentation using K-Means
- Machine learning model comparison
- Feature importance analysis
- Prediction history stored in MySQL
- Input validation and error handling

## Dataset

The project uses the Online Retail dataset containing historical retail transaction records.

| Dataset Information | Count |
|---|---:|
| Cleaned transaction records | 536,641 |
| Customers | 4,372 |
| Unique product codes | 4,070 |

Customer behavioral features are constructed using historical purchasing and cancellation activity.

## Machine Learning Models

### CatBoost Classification

CatBoost is used to classify customers into two cancellation risk categories:

- Lower Risk
- Elevated Risk

### Model Performance

| Evaluation Metric | Value |
|---|---:|
| Accuracy | 84.97% |
| Precision | 30.66% |
| Recall | 34.93% |
| F1 Score | 32.65% |
| ROC-AUC | 72.74% |
| Average Precision | 29.85% |
| Decision Threshold | 67.45% |

### K-Means Clustering

K-Means clustering is used to segment customers into two groups based on their historical purchasing and behavioral characteristics.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Python, FastAPI |
| Database | MySQL 8 |
| Classification | CatBoost |
| Clustering | K-Means |
| Data Processing | Pandas, NumPy |
| Machine Learning | Scikit-learn |
| Model Serialization | Joblib |
| Version Control | Git and GitHub |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database Hosting | Railway |

## System Architecture

The React frontend communicates with the FastAPI backend through REST APIs. The backend processes customer inputs using trained machine learning models and stores prediction results in the cloud-hosted MySQL database.

## Security and Validation

- Backend input validation using Pydantic
- Parameterized SQL queries
- Database credentials managed through environment variables
- HTTPS communication
- TLS-encrypted database connections
- CORS configuration
- Frontend and backend error handling

## Project Limitations

- The risk score is not a calibrated probability.
- Predictions depend on historical customer behavior.
- The model may produce false positives and false negatives.
- The public demonstration is intended for sample data only.
- Database server certificate identity verification requires further configuration.
- Free cloud hosting services may introduce startup delays and resource limitations.

## Future Enhancements

- User authentication and role-based access
- Improved model recall and precision
- Automated model retraining
- Real-time transaction integration
- Enhanced reporting and analytics
- Production-grade database security

## Conclusion

ReturnScope demonstrates the practical integration of machine learning, retail analytics, full-stack web development, and cloud deployment to support customer cancellation risk assessment.

## Team

Developed as an academic machine learning and full-stack development project.