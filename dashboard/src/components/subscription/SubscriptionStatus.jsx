import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Calendar, 
  AlertCircle, 
  CheckCircle, 
  Clock,
  DollarSign,
  Download,
  RefreshCw,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import axios from 'axios';
import toast from 'react-hot-toast';

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_your_key_here');

// Renewal Payment Form Component
const RenewalPaymentForm = ({ amount, onPaymentSuccess, onCancel }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [clientSecret, setClientSecret] = useState('');
  const { user, authAxios } = useAuth();

  useEffect(() => {
    const createPaymentIntent = async () => {
      try {
        const response = await authAxios.post('/subscriptions/create-payment-intent', {
          subscriptionType: 'monthly_renewal'
        });
        setClientSecret(response.data.clientSecret);
      } catch (error) {
        toast.error('Failed to initialize payment');
      }
    };

    createPaymentIntent();
  }, [authAxios]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!stripe || !elements || !clientSecret) {
      return;
    }

    setIsProcessing(true);

    const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: {
        card: elements.getElement(CardElement),
        billing_details: {
          name: user.name,
          email: user.email,
        },
      }
    });

    if (error) {
      toast.error(error.message);
      setIsProcessing(false);
    } else if (paymentIntent.status === 'succeeded') {
      try {
        const response = await authAxios.post('/subscriptions/confirm-payment', {
          paymentIntentId: paymentIntent.id,
          subscriptionType: 'monthly_renewal'
        });
        
        toast.success('Payment successful! Subscription renewed.');
        onPaymentSuccess();
      } catch (error) {
        toast.error('Payment succeeded but failed to update subscription');
      }
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-gray-50 p-4 rounded-lg">
        <div className="flex justify-between items-center">
          <span className="text-lg font-medium">Monthly Renewal</span>
          <span className="text-2xl font-bold text-blue-600">${amount.toFixed(2)}</span>
        </div>
      </div>

      <div className="border border-gray-300 rounded-lg p-4">
        <CardElement
          options={{
            style: {
              base: {
                fontSize: '16px',
                color: '#424770',
                '::placeholder': {
                  color: '#aab7c4',
                },
              },
            },
          }}
        />
      </div>

      <div className="flex space-x-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!stripe || isProcessing}
          className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 font-medium"
        >
          {isProcessing ? 'Processing...' : `Pay $${amount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

// Main Subscription Status Component
const SubscriptionStatus = () => {
  const [statusData, setStatusData] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showRenewalForm, setShowRenewalForm] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const { user, token, authAxios } = useAuth();

  // Fetch subscription status
  const fetchSubscriptionStatus = async () => {
    try {
      setLoading(true);
      const response = await authAxios.get('/subscriptions/status');
      setStatusData(response.data);
    } catch (error) {
      console.error('Error fetching subscription status:', error);
      toast.error('Failed to load subscription status');
    } finally {
      setLoading(false);
    }
  };

  // Fetch payment history
  const fetchPaymentHistory = async () => {
    try {
      setHistoryLoading(true);
      const response = await authAxios.get('/subscriptions/payment-history');
      setPaymentHistory(response.data.payments || []);
    } catch (error) {
      console.error('Error fetching payment history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchSubscriptionStatus();
      fetchPaymentHistory();
    }
  }, [token]);

  // Handle renewal button click
  const handleRenewClick = () => {
    setShowRenewalForm(true);
  };

  // Handle successful renewal
  const handleRenewalSuccess = () => {
    setShowRenewalForm(false);
    fetchSubscriptionStatus();
    fetchPaymentHistory();
  };

  // Handle receipt download
  const handleDownloadReceipt = (payment) => {
    try {
      toast.loading('Generating receipt...', { id: 'receipt' });
      
      // Generate receipt HTML
      const receiptHTML = generateReceiptHTML(payment);
      
      // Create blob and download
      const blob = new Blob([receiptHTML], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${payment.id}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success('Receipt downloaded successfully!', { id: 'receipt' });
    } catch (error) {
      console.error('Error downloading receipt:', error);
      toast.error('Failed to download receipt', { id: 'receipt' });
    }
  };

  // Generate receipt HTML
  const generateReceiptHTML = (payment) => {
    const formatDate = (dateString) => {
      if (!dateString) return 'N/A';
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    };

    const formatCurrency = (amount) => {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
      }).format(amount);
    };

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Payment Receipt - RentEasy</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 20px;
            background: #f5f5f5;
          }
          .receipt {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #eaeaea;
          }
          .header h1 {
            color: #4F46E5;
            margin: 0;
            font-size: 32px;
          }
          .header p {
            color: #666;
            margin: 5px 0 0;
          }
          .receipt-id {
            text-align: right;
            color: #666;
            font-size: 14px;
            margin-bottom: 20px;
          }
          .info-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
            margin-bottom: 30px;
          }
          .info-item {
            padding: 15px;
            background: #f9f9f9;
            border-radius: 8px;
          }
          .info-label {
            font-size: 14px;
            color: #666;
            margin-bottom: 5px;
          }
          .info-value {
            font-size: 18px;
            font-weight: bold;
            color: #333;
          }
          .amount {
            font-size: 24px;
            color: #4F46E5;
            font-weight: bold;
          }
          .table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
          }
          .table th {
            background: #f0f0f0;
            padding: 12px;
            text-align: left;
            font-size: 14px;
          }
          .table td {
            padding: 12px;
            border-bottom: 1px solid #eaeaea;
          }
          .total {
            text-align: right;
            font-size: 18px;
            font-weight: bold;
            padding-top: 20px;
            border-top: 2px solid #eaeaea;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #eaeaea;
            color: #999;
            font-size: 12px;
          }
          .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            background: #10B981;
            color: white;
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            <h1>RentEasy</h1>
            <p>Payment Receipt</p>
          </div>
          
          <div class="receipt-id">
            Receipt #: ${payment.id}
            <br>
            Date: ${new Date().toLocaleDateString()}
          </div>
          
          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">Customer</div>
              <div class="info-value">${user?.name || 'N/A'}</div>
              <div style="font-size:14px; color:#666;">${user?.email || 'N/A'}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Payment Method</div>
              <div class="info-value">Stripe</div>
              <div style="font-size:14px; color:#666;">${payment.stripeId || 'N/A'}</div>
            </div>
          </div>
          
          <table class="table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Period</th>
                <th>Status</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${payment.type} Subscription</td>
                <td>${formatDate(payment.period.start)} - ${formatDate(payment.period.end)}</td>
                <td><span class="status-badge">${payment.status}</span></td>
                <td style="text-align: right; font-weight: bold;">${formatCurrency(payment.amount)}</td>
              </tr>
            </tbody>
          </table>
          
          <div class="total">
            Total: ${formatCurrency(payment.amount)}
          </div>
          
          <div style="margin-top: 30px; padding: 20px; background: #f9f9f9; border-radius: 8px;">
            <h3 style="margin-top: 0;">Transaction Details</h3>
            <table style="width: 100%; font-size: 14px;">
              <tr>
                <td style="padding: 5px 0; color: #666;">Transaction ID:</td>
                <td style="padding: 5px 0;">${payment.stripeId || 'N/A'}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0; color: #666;">Payment Date:</td>
                <td style="padding: 5px 0;">${formatDate(payment.date)}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0; color: #666;">Payment Status:</td>
                <td style="padding: 5px 0;">${payment.status}</td>
              </tr>
            </table>
          </div>
          
          <div class="footer">
            <p>Thank you for using RentEasy!</p>
            <p>This is an electronically generated receipt. No signature required.</p>
            <p>© ${new Date().getFullYear()} RentEasy. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800 border-green-200';
      case 'expired': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'inactive': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return <CheckCircle className="w-5 h-5" />;
      case 'expired': return <Clock className="w-5 h-5" />;
      case 'inactive': return <AlertCircle className="w-5 h-5" />;
      default: return <AlertCircle className="w-5 h-5" />;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2 mb-6"></div>
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded"></div>
            <div className="h-4 bg-gray-200 rounded w-5/6"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!statusData) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-600">Unable to load subscription status</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Status Card */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-6 border-b">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Subscription Status</h2>
              <p className="text-gray-600">Manage your subscription and payments</p>
            </div>
            <span className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-medium border ${getStatusColor(statusData.status)}`}>
              {getStatusIcon(statusData.status)}
              <span className="ml-2 capitalize">{statusData.status}</span>
            </span>
          </div>
        </div>

        <div className="p-6">
          {/* Status Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-2">
                <Calendar className="w-5 h-5 text-gray-500 mr-2" />
                <h3 className="font-medium text-gray-900">Expiry Date</h3>
              </div>
              <p className="text-lg font-semibold text-gray-900">
                {statusData.expiryDate ? formatDate(statusData.expiryDate) : 'Not set'}
              </p>
              {statusData.daysRemaining > 0 && (
                <p className="text-sm text-green-600 mt-1">
                  {statusData.daysRemaining} days remaining
                </p>
              )}
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-2">
                <DollarSign className="w-5 h-5 text-gray-500 mr-2" />
                <h3 className="font-medium text-gray-900">Next Payment</h3>
              </div>
              <p className="text-lg font-semibold text-gray-900">
                {formatCurrency(statusData.nextPaymentAmount)}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                {user?.firstTimePayment ? 'First-time fee' : 'Monthly renewal'}
              </p>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-2">
                <CreditCard className="w-5 h-5 text-gray-500 mr-2" />
                <h3 className="font-medium text-gray-900">Last Payment</h3>
              </div>
              {statusData.lastPayment ? (
                <>
                  <p className="text-lg font-semibold text-gray-900">
                    {formatCurrency(statusData.lastPayment.amount)}
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    {formatDate(statusData.lastPayment.date)}
                  </p>
                </>
              ) : (
                <p className="text-gray-500">No payments yet</p>
              )}
            </div>
          </div>

          {/* Grace Period Warning */}
          {statusData.isInGracePeriod && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
              <div className="flex items-start">
                <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3" />
                <div className="flex-1">
                  <h3 className="font-medium text-yellow-800">Grace Period Active</h3>
                  <p className="text-yellow-700 mt-1">
                    Your subscription has expired but you have <strong>{statusData.gracePeriodDaysLeft} days</strong> to renew without losing access to features.
                  </p>
                  <button
                    onClick={handleRenewClick}
                    className="mt-3 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm font-medium inline-flex items-center"
                  >
                    Renew Now
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Renewal Reminder */}
          {statusData.shouldRenew && statusData.status === 'active' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-start">
                <Clock className="w-5 h-5 text-blue-600 mt-0.5 mr-3" />
                <div className="flex-1">
                  <h3 className="font-medium text-blue-800">Renewal Due Soon</h3>
                  <p className="text-blue-700 mt-1">
                    Your subscription expires in <strong>{statusData.daysRemaining} days</strong>. Renew now to avoid interruption.
                  </p>
                  <button
                    onClick={handleRenewClick}
                    className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium inline-flex items-center"
                  >
                    Renew Now
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Features Available */}
          <div className="border-t pt-6">
            <h3 className="font-medium text-gray-900 mb-3">Features Available</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(statusData.featuresAvailable).map(([feature, available]) => (
                <div key={feature} className={`flex items-center p-3 rounded-lg ${available ? 'bg-green-50' : 'bg-gray-100'}`}>
                  <div className={`w-3 h-3 rounded-full mr-3 ${available ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  <span className={available ? 'text-gray-900' : 'text-gray-500'}>
                    {feature.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Payment History Card */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-gray-900">Payment History</h2>
          <p className="text-gray-600">Your recent subscription payments</p>
        </div>

        <div className="p-6">
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : paymentHistory.length === 0 ? (
            <div className="text-center py-8">
              <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500">No payment history found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {paymentHistory.map((payment) => (
                <div key={payment.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(payment.amount)}
                        </span>
                        <span className="text-sm text-gray-500">•</span>
                        <span className="text-sm text-gray-600">{payment.type}</span>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          payment.status === 'Completed' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {payment.status}
                        </span>
                      </div>
                      <div className="flex items-center text-sm text-gray-500 mt-1">
                        <Calendar className="w-4 h-4 mr-1" />
                        {formatDate(payment.date)}
                        <span className="mx-2">•</span>
                        <span>Period: {formatDate(payment.period.start)} - {formatDate(payment.period.end)}</span>
                      </div>
                    </div>
                    
                    {/* Download Receipt Button - Only show for completed payments */}
                    {payment.status === 'Completed' && (
                      <button
                        onClick={() => handleDownloadReceipt(payment)}
                        className="p-2 text-blue-600 hover:text-blue-800 rounded-full hover:bg-blue-50 transition-colors"
                        title="Download Receipt"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Renewal Payment Modal */}
      {showRenewalForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Renew Subscription</h2>
            <Elements stripe={stripePromise}>
              <RenewalPaymentForm
                amount={statusData.nextPaymentAmount}
                onPaymentSuccess={handleRenewalSuccess}
                onCancel={() => setShowRenewalForm(false)}
              />
            </Elements>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionStatus;