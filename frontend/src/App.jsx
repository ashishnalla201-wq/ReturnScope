
import { useState, useEffect } from 'react';
import axios from 'axios';
import { History } from 'lucide-react';
import {
  LayoutDashboard, BrainCircuit, Package, Users,
  ChartNoAxesCombined, Activity, ShoppingCart,
  ArrowUpRight, RefreshCw, Menu, X, ShieldCheck,
  AlertTriangle, Database, Search, Zap
} from 'lucide-react';

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, Area,
  PieChart, Pie, Cell
} from 'recharts';

import './App.css';

const API = 'https://returnscope-backend.onrender.com/api';

const COLORS = ['#2563eb', '#14b8a6', '#f59e0b', '#8b5cf6'];

const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Risk Prediction', icon: BrainCircuit },
  { name: 'Product Analytics', icon: Package },
  { name: 'Customer Segments', icon: Users },
  { name: 'Transaction Trends', icon: ChartNoAxesCombined },
  { name: 'Model Performance', icon: Activity },
  { name: 'Prediction History', icon: History }
];

const defaults = {
  PurchaseInvoices: 8,
  PurchaseLines: 65,
  TotalUnits: 250,
  Spend: 850,
  UniqueProducts: 25,
  MeanPrice: 3.4,
  RecencyDays: 10,
  MeanBasketValue: 106.25,
  PastCancellationInvoices: 2,
  PastNegativeLines: 4,
  PastCancellationFraction: 0.2,
  MeanProductCancellationFraction: 0.05
};

const fieldLabels = {
  PurchaseInvoices: 'Purchase Invoices',
  PurchaseLines: 'Purchase Lines',
  TotalUnits: 'Total Units Purchased',
  Spend: 'Total Spending (£)',
  UniqueProducts: 'Unique Products',
  MeanPrice: 'Average Unit Price (£)',
  RecencyDays: 'Days Since Last Purchase',
  MeanBasketValue: 'Average Basket Value (£)',
  PastCancellationInvoices: 'Past Cancelled Invoices',
  PastNegativeLines: 'Past Negative Quantity Lines',
  PastCancellationFraction: 'Past Cancellation Fraction',
  MeanProductCancellationFraction: 'Mean Product Cancellation Fraction'
};

const number = value => Number(value ?? 0).toLocaleString('en-IN');

const percent = value => `${(Number(value ?? 0) * 100).toFixed(2)}%`;

function StatCard({ title, value, icon: Icon, color, subtitle }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <div className={`stat-icon ${color}`}>
          <Icon size={22} />
        </div>
        <ArrowUpRight size={17} className="muted" />
      </div>
      <p>{title}</p>
      <h2>{value}</h2>
      <span>{subtitle}</span>
    </div>
  );
}

function Panel({ title, subtitle, children }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function App() {
  const [page, setPage] = useState('Overview');
  const [sidebar, setSidebar] = useState(false);
  const [data, setData] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [form, setForm] = useState(defaults);
  const [result, setResult] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState('');
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);

    const endpoints = {
  overview: 'overview',
  products: 'products?limit=1000',
  monthly: 'monthly',
  countries: 'countries',
  clusters: 'clusters',
  models: 'models',
  metrics: 'metrics',
  features: 'features',
  sample: 'sample',
  health: 'health',
  history: 'history'
};

    const responses = await Promise.allSettled(
      Object.entries(endpoints).map(async ([key, path]) => {
        const response = await axios.get(`${API}/${path}`, {
          timeout: 15000
        });
        return [key, response.data];
      })
    );

    const nextData = {};
    const nextErrors = {};

    responses.forEach((response, index) => {
      const key = Object.keys(endpoints)[index];

      if (response.status === 'fulfilled') {
        nextData[response.value[0]] = response.value[1];
      } else {
        nextErrors[key] = 'Unable to load this data.';
      }
    });

    setData(nextData);
    setErrors(nextErrors);
    setConnected(Boolean(nextData.health));

    if (nextData.sample) {
      setForm(nextData.sample);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleChange = (key, value) => {
    setForm(previous => {
      const updated = {
        ...previous,
        [key]: value === '' ? '' : Number(value)
      };

      if (updated.PurchaseInvoices > 0) {
        updated.MeanBasketValue =
          updated.Spend / updated.PurchaseInvoices;

        updated.PastCancellationFraction =
          updated.PastCancellationInvoices /
          (
            updated.PurchaseInvoices +
            updated.PastCancellationInvoices
          );
      }

      return updated;
    });
  };

  const predict = async event => {
    event.preventDefault();
    setPredicting(true);
    setPredictionError('');
    setResult(null);

    try {
      const response = await axios.post(`${API}/predict`, form);
      setResult(response.data);
      if (response.data.database_saved) {
  axios.get(`${API}/history`)
    .then(res => {
      setData(previous => ({
        ...previous,
        history: res.data
      }));
    })
    .catch(error => {
      console.error('History refresh failed:', error);
    });
}
    } catch (error) {
  console.error("Prediction error:", error);

  const detail = error.response?.data?.detail;

  if (Array.isArray(detail)) {
    setPredictionError(
      detail.map(item =>
        `${item.loc?.slice(1).join('.') || 'Input'}: ${item.msg}`
      ).join(', ')
    );
  } else if (error.response?.status === 422) {
    setPredictionError("Invalid input values. Please check all fields.");
  } else if (error.response?.status === 500) {
    setPredictionError("Backend server error. Please try again.");
  } else if (typeof detail === 'string') {
    setPredictionError(detail);
  } else if (!error.response) {
    setPredictionError("Unable to connect to the server. Please try again.");
  } else {
    setPredictionError("Prediction failed. Please check your inputs.");
  }
} finally {
  setPredicting(false);
}
};

const overview = data.overview || {};
  const monthly = data.monthly || [];
  const products = data.products || [];
  const countries = data.countries || [];
  const clusters = data.clusters || [];
  const models = data.models || [];
  const features = data.features || [];
  const metrics = data.metrics?.metrics || overview.metrics || {};

  const filteredProducts = products.filter(product =>
    `${product.StockCode} ${product.Description}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const countryChart = [...countries]
    .sort((a, b) => b.sum - a.sum)
    .slice(0, 10);

  const invoiceDistribution = [
    {
      name: 'Non-cancellation invoices',
      value: Math.max(
        0,
        (overview.total_invoices || 0) -
        (overview.cancelled_invoices || 0)
      )
    },
    {
      name: 'Cancellation invoices',
      value: overview.cancelled_invoices || 0
    }
  ];

  const MonthlyChart = () => (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={monthly}>
        <defs>
          <linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="Month" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend />
        <Area
          type="monotone"
          dataKey="size"
          name="Total Invoices"
          stroke="#2563eb"
          strokeWidth={2}
          fill="url(#areaBlue)"
        />
        <Area
          type="monotone"
          dataKey="sum"
          name="Cancelled Invoices"
          stroke="#f97316"
          strokeWidth={2}
          fill="#f97316"
          fillOpacity={0.08}
        />
      </AreaChart>
    </ResponsiveContainer>
  );

  const ProductTable = ({ rows }) => (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Product Code</th>
            <th>Description</th>
            <th>Sold Units</th>
            <th>Cancelled Units</th>
            <th>Cancellation Fraction</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((product, i) => (
            <tr key={`${product.StockCode}-${i}`}>
              <td className="code">{product.StockCode}</td>
              <td>{product.Description}</td>
              <td>{number(product.SaleUnits)}</td>
              <td>{number(product.CancelledUnits)}</td>
              <td>
                <span className="rate-badge">
                  {percent(product.CancellationLineFraction)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No products found.</p>}
    </div>
  );

  return (
    <div className="app-layout">

      {sidebar && (
        <div className="overlay" onClick={() => setSidebar(false)} />
      )}

      <aside className={`sidebar ${sidebar ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon"><Zap size={25} /></div>
          <div>
            <h2>ReturnScope</h2>
            <span>Retail Intelligence</span>
          </div>
          <button
            className="mobile-close"
            onClick={() => setSidebar(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {navigation.map(item => (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? 'active' : ''}`}
              onClick={() => {
                setPage(item.name);
                setSidebar(false);
              }}
            >
              <item.icon size={20} />
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-box">
            <div className="system-title">
              <span className={`dot ${connected ? 'online' : 'offline'}`} />
              {connected ? 'Backend Connected' : 'Backend Offline'}
            </div>
            <p>CatBoost + K-Means</p>
          </div>
          <div className="version">ReturnScope v1.0</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebar(true)}>
              <Menu />
            </button>
            <span>Workspace / {page}</span>
          </div>
          <div className="topbar-right">
            <button className="refresh-btn" onClick={fetchData}>
              <RefreshCw size={17} className={loading ? 'spin' : ''} />
              Refresh
            </button>
            <div className="avatar">RS</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">RETAIL ANALYTICS PLATFORM</div>
              <h1>{page}</h1>
              <p>Product returns and cancellation pattern analysis</p>
            </div>
            <span className={`connection ${connected ? '' : 'disconnected'}`}>
              <span className={`dot ${connected ? 'online' : 'offline'}`} />
              {connected ? 'API Connected' : 'API Offline'}
            </span>
          </div>

          {loading && <div className="notice">Loading analytics...</div>}

          {!loading && Object.keys(errors).length > 0 && (
            <div className="error-box">
              Could not load: {Object.keys(errors).join(', ')}.
              Check the FastAPI server and refresh.
            </div>
          )}

          {page === 'Overview' && (
            <>
              <div className="hero">
                <div>
                  <span className="hero-tag">MACHINE LEARNING POWERED</span>
                  <h2>Understand your retail patterns.</h2>
                  <p>
                    Discover cancellation trends, analyse customer
                    behaviour and assess future cancellation risk.
                  </p>
                  <button
                    className="hero-button"
                    onClick={() => setPage('Risk Prediction')}
                  >
                    Analyse Customer <ArrowUpRight size={18} />
                  </button>
                </div>
                <BrainCircuit className="hero-icon" size={145} />
              </div>

              <div className="stats-grid">
                <StatCard
                  title="Total Transactions"
                  value={data.overview ? number(overview.total_transactions) : '—'}
                  icon={ShoppingCart}
                  color="blue"
                  subtitle="Cleaned transaction lines"
                />
                <StatCard
                  title="Unique Customers"
                  value={data.overview ? number(overview.unique_customers) : '—'}
                  icon={Users}
                  color="green"
                  subtitle="Identified customers"
                />
                <StatCard
                  title="Unique Products"
                  value={data.overview ? number(overview.unique_products) : '—'}
                  icon={Package}
                  color="purple"
                  subtitle="Distinct product codes"
                />
                <StatCard
                  title="Cancelled Invoices"
                  value={data.overview ? number(overview.cancelled_invoices) : '—'}
                  icon={AlertTriangle}
                  color="orange"
                  subtitle="Cancellation-marked invoices"
                />
              </div>

              <div className="chart-grid">
                <Panel title="Transaction Activity" subtitle="Monthly invoice trends">
                  <MonthlyChart />
                </Panel>

                <Panel title="Invoice Distribution" subtitle="Cancellation-marked invoices">
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={invoiceDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={62}
                        outerRadius={95}
                        paddingAngle={3}
                      >
                        <Cell fill="#2563eb" />
                        <Cell fill="#f97316" />
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="center-stat">
                    <h2>
                      {data.overview
                        ? `${overview.cancellation_percentage}%`
                        : '—'}
                    </h2>
                    <p>Invoice cancellation fraction</p>
                  </div>
                </Panel>
              </div>

              <Panel title="Product Cancellation Patterns" subtitle="Products with at least 50 eligible transaction lines">
                <ProductTable rows={products.slice(0, 5)} />
              </Panel>
            </>
          )}

          {page === 'Risk Prediction' && (
            <div className="prediction-grid">
              <Panel
                title="Customer Information"
                subtitle="Enter customer behaviour from the previous 90 days"
              >
                <form onSubmit={predict}>
                  <div className="form-grid">
                    {Object.entries(form).map(([key, value]) => {
                      const calculated = [
                        'MeanBasketValue',
                        'PastCancellationFraction'
                      ].includes(key);

                      return (
                        <div className="form-field" key={key}>
                          <label>{fieldLabels[key] || key}</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            required
                            readOnly={calculated}
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                          />
                          {calculated && <small>Automatically calculated</small>}
                        </div>
                      );
                    })}
                  </div>

                  {predictionError && (
                    <div className="error-box">{predictionError}</div>
                  )}

                  <div className="form-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => {
                        setForm(data.sample || defaults);
                        setResult(null);
                        setPredictionError('');
                      }}
                    >
                      <RefreshCw size={16} /> Reset
                    </button>
                    <button
                      className="primary-button"
                      disabled={predicting}
                      type="submit"
                    >
                      <BrainCircuit size={19} />
                      {predicting ? 'Analysing...' : 'Predict Cancellation Risk'}
                    </button>
                  </div>
                </form>
              </Panel>

              <Panel title="Risk Assessment" subtitle="CatBoost classification output">
                {result ? (
                  <div className="result">
                    <div className={`result-icon ${result.prediction ? 'high' : 'low'}`}>
                      {result.prediction
                        ? <AlertTriangle size={32} />
                        : <ShieldCheck size={32} />}
                    </div>

                    <span className={`risk-label ${result.prediction ? 'high' : 'low'}`}>
                      {result.risk_level}
                    </span>

                    <div className="risk-circle" style={{
                      '--score': `${result.risk_score}%`,
                      '--risk-color': result.prediction ? '#ef4444' : '#16a34a'
                    }}>
                      <div>
                        <h2>{result.risk_score}%</h2>
                        <p>Risk Score</p>
                      </div>
                    </div>

                    <div className="result-row">
                      <span>Model</span>
                      <strong>{result.model}</strong>
                    </div>

                    <div className="result-row">
                      <span>Decision Threshold</span>
                      <strong>{result.threshold}%</strong>
                    </div>

                    <div className="result-row">
                      <span>Customer Segment</span>
                      <strong>Cluster {result.customer_cluster}</strong>
                    </div>

                    <div className="recommendation">
                      <strong>Recommendation</strong>
                      <p>{result.recommendation}</p>
                    </div>

                    <p className="disclaimer">{result.note}</p>
                    <div className="notice" style={{ marginTop: '15px' }}>
  {result.database_saved
    ? `Saved to MySQL — Prediction #${result.prediction_id}`
    : 'Prediction generated, but saving status unavailable.'}
</div>
                  </div>
                ) : (
                  <div className="empty-result">
                    <BrainCircuit size={65} strokeWidth={1} />
                    <h3>No prediction yet</h3>
                    <p>Submit the customer information to generate a risk assessment.</p>
                  </div>
                )}
              </Panel>
            </div>
          )}

          {page === 'Product Analytics' && (
            <>
              <Panel title="Top Cancellation Patterns" subtitle="Ranked by cancellation-line fraction">
                <ResponsiveContainer width="100%" height={330}>
                  <BarChart data={products.slice(0, 12)}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="StockCode" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={percent} domain={[0, 1]} />
                    <Tooltip formatter={value => percent(value)} />
                    <Bar
                      dataKey="CancellationLineFraction"
                      name="Cancellation Fraction"
                      fill="#2563eb"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel title="Product Explorer" subtitle={`${filteredProducts.length} matching product records`}>
                <div className="search-box">
                  <Search size={19} />
                  <input
                    placeholder="Search product code or description..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <ProductTable rows={filteredProducts.slice(0, 100)} />
                <p className="disclaimer">Showing up to 100 matching records.</p>
              </Panel>
            </>
          )}

          {page === 'Customer Segments' && (
            <>
              <div className="segment-grid">
                {clusters.map((cluster, index) => (
                  <Panel
                    key={cluster.Cluster ?? index}
                    title={`Customer Cluster ${cluster.Cluster ?? index}`}
                    subtitle="K-Means behavioural segmentation"
                  >
                    <div className="segment-count">
                      <Users size={30} />
                      <h2>{number(cluster.Customers)}</h2>
                      <span>Customers</span>
                    </div>

                    {Object.entries(cluster)
                      .filter(([key]) => !['Cluster', 'Customers'].includes(key))
                      .map(([key, value]) => (
                        <div className="result-row" key={key}>
                          <span>{fieldLabels[key] || key}</span>
                          <strong>
                            {key.includes('Fraction')
                              ? percent(value)
                              : Number(value).toLocaleString('en-IN', {
                                  maximumFractionDigits: 2
                                })}
                          </strong>
                        </div>
                      ))}
                  </Panel>
                ))}
              </div>

              <Panel title="Customer Segment Distribution" subtitle="Number of customers in each cluster">
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={clusters}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="Cluster" tickFormatter={v => `Cluster ${v}`} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="Customers" radius={[8, 8, 0, 0]}>
                      {clusters.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <div className="notice">
                Cluster profiles display median customer characteristics.
                Clusters are descriptive groups, not confirmed risk categories.
              </div>
            </>
          )}

          {page === 'Transaction Trends' && (
            <>
              <Panel title="Monthly Transaction Trends" subtitle="Total invoices and cancellation activity">
                <MonthlyChart />
              </Panel>

              <Panel title="Country-wise Cancellations" subtitle="Top countries by cancellation invoice count">
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={countryChart} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" />
                    <YAxis
                      dataKey="Country"
                      type="category"
                      width={115}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="sum"
                      name="Cancelled Invoices"
                      fill="#14b8a6"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel title="Country Statistics" subtitle="Countries with at least 30 invoices">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Country</th>
                        <th>Total Invoices</th>
                        <th>Cancelled Invoices</th>
                        <th>Cancellation Fraction</th>
                      </tr>
                    </thead>
                    <tbody>
                      {countries.map(country => (
                        <tr key={country.Country}>
                          <td>{country.Country}</td>
                          <td>{number(country.size)}</td>
                          <td>{number(country.sum)}</td>
                          <td>{percent(country.mean)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </>
          )}

          {page === 'Model Performance' && (
            <>
              <div className="model-banner">
                <div className="stat-icon blue">
                  <BrainCircuit size={26} />
                </div>
                <div>
                  <p>Selected Classification Model</p>
                  <h2>{data.metrics?.model || overview.model || '—'}</h2>
                  <span>Selected using validation Average Precision</span>
                </div>
              </div>

              <div className="metrics-grid">
                {Object.entries(metrics).map(([key, value]) => (
                  <div className="metric-card" key={key}>
                    <p>{key.replaceAll('_', ' ')}</p>
                    <h2>{percent(value)}</h2>
                    <div className="progress-track">
                      <div style={{ width: percent(value) }} />
                    </div>
                  </div>
                ))}
              </div>

              <Panel title="Model Comparison" subtitle="Validation performance of classifier configurations">
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={models} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" domain={[0, 1]} />
                    <YAxis
                      type="category"
                      dataKey="Model"
                      width={150}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip formatter={v => Number(v).toFixed(4)} />
                    <Legend />
                    <Bar dataKey="AveragePrecision" name="Average Precision" fill="#2563eb" />
                    <Bar dataKey="ROC_AUC" name="ROC AUC" fill="#14b8a6" />
                    <Bar dataKey="F1_Score" name="F1 Score" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel title="Feature Importance" subtitle="Contribution ranking from the selected model">
                <ResponsiveContainer width="100%" height={420}>
                  <BarChart data={features} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" />
                    <YAxis
                      dataKey="Feature"
                      type="category"
                      width={175}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="Importance"
                      fill="#8b5cf6"
                      radius={[0, 5, 5, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <div className="notice">
                <strong>Model limitations:</strong> The majority-class
                baseline accuracy is {data.metrics
                  ? percent(data.metrics.baseline_accuracy)
                  : 'unavailable'}.
                Accuracy alone is not sufficient because the dataset is
                imbalanced. Predictions are decision-support scores,
                not guaranteed outcomes.
              </div>
            </>
          )}

{page === 'Prediction History' && (
  <Panel
    title="Prediction History"
    subtitle="Customer predictions stored in MySQL"
  >
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Prediction ID</th>
            <th>Date & Time</th>
            <th>Model</th>
            <th>Purchase Invoices</th>
            <th>Spending (£)</th>
            <th>Risk Score</th>
            <th>Risk Level</th>
            <th>Customer Cluster</th>
          </tr>
        </thead>

        <tbody>
          {(data.history || []).map(item => (
            <tr key={item.id}>

              <td className="code">
                #{item.id}
              </td>

              <td>
                {new Date(item.created_at).toLocaleString('en-IN')}
              </td>

              <td>{item.model_name}</td>

              <td>{item.purchase_invoices}</td>

              <td>£{Number(item.spend).toFixed(2)}</td>

              <td>{Number(item.risk_score).toFixed(2)}%</td>

              <td>
                <span className={`risk-label ${item.prediction ? 'high' : 'low'}`}>
                  {item.risk_level}
                </span>
              </td>

              <td>Cluster {item.customer_cluster}</td>

            </tr>
          ))}
        </tbody>
      </table>

      {!(data.history || []).length && (
        <p className="empty">
          No prediction records available.
        </p>
      )}
    </div>
  </Panel>
)}

          <footer>
            <span>© ReturnScope — Retail Intelligence Platform</span>
            <span><Database size={14} /> CSV + ML Artifacts</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;

