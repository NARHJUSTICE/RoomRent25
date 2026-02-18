import React, { useState, useEffect } from 'react';
import { 
  Users, 
  CreditCard, 
  DollarSign, 
  UserCheck, 
  UserX,
  TrendingUp,
  Calendar,
  Eye
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import axios from 'axios';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { token, authAxios } = useAuth();

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      const response = await authAxios.get('/admin/dashboard-stats');
      setStats(response.data.stats);
    } catch (error) {
      console.error('Error fetching admin stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Chart data
  const userRoleData = {
    labels: ['Students', 'Government Workers', 'Families', 'Landlords'],
    datasets: [
      {
        data: [
          stats?.users.byRole.students || 0,
          stats?.users.byRole.governmentWorkers || 0,
          stats?.users.byRole.families || 0,
          stats?.users.byRole.landlords || 0
        ],
        backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'],
        borderWidth: 0
      }
    ]
  };

  const subscriptionData = {
    labels: ['Active', 'Expired', 'Inactive'],
    datasets: [
      {
        data: [
          stats?.users.activeSubscriptions || 0,
          stats?.users.expiredSubscriptions || 0,
          stats?.users.inactiveUsers || 0
        ],
        backgroundColor: ['#10B981', '#F59E0B', '#6B7280'],
        borderWidth: 0
      }
    ]
  };

  const StatCard = ({ title, value, icon: Icon, color, subtitle }) => (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-full ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );

  const RecentUserRow = ({ user }) => (
    <div className="flex items-center justify-between py-3 border-b last:border-0">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
          <span className="text-sm font-medium text-gray-600">
            {user.name?.charAt(0) || 'U'}
          </span>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">{user.name}</p>
          <p className="text-xs text-gray-500">{user.email}</p>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        <span className={`px-2 py-1 text-xs rounded-full ${
          user.subscriptionStatus === 'active' 
            ? 'bg-green-100 text-green-800'
            : user.subscriptionStatus === 'expired'
            ? 'bg-yellow-100 text-yellow-800'
            : 'bg-gray-100 text-gray-800'
        }`}>
          {user.subscriptionStatus}
        </span>
        <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
          {user.role}
        </span>
      </div>
    </div>
  );

  const RecentPaymentRow = ({ payment }) => (
    <div className="flex items-center justify-between py-3 border-b last:border-0">
      <div>
        <p className="text-sm font-medium text-gray-900">
          {payment.user?.name || 'Unknown User'}
        </p>
        <p className="text-xs text-gray-500">{payment.user?.email}</p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-gray-900">
          ${payment.amount?.toFixed(2)}
        </p>
        <p className="text-xs text-gray-500">
          {new Date(payment.createdAt).toLocaleDateString()}
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <button
          onClick={fetchDashboardStats}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center"
        >
          <Eye className="w-4 h-4 mr-2" />
          Refresh
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Users"
          value={stats?.users.total || 0}
          icon={Users}
          color="bg-blue-600"
        />
        <StatCard
          title="Active Subscriptions"
          value={stats?.users.activeSubscriptions || 0}
          icon={UserCheck}
          color="bg-green-600"
        />
        <StatCard
          title="Total Revenue"
          value={`$${stats?.revenue.total?.toFixed(2) || 0}`}
          icon={DollarSign}
          color="bg-purple-600"
          subtitle={`Last 30 days: $${stats?.revenue.last30Days?.toFixed(2) || 0}`}
        />
        <StatCard
          title="ID Proof Uploads"
          value={stats?.users.withIDProof || 0}
          icon={CreditCard}
          color="bg-orange-600"
          subtitle={`${Math.round((stats?.users.withIDProof / stats?.users.total) * 100)}% of users`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Users by Role</h2>
          <div className="h-64">
            <Bar 
              data={userRoleData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false }
                }
              }}
            />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Subscription Status</h2>
          <div className="h-64">
            <Doughnut 
              data={subscriptionData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom' }
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Users */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Users</h2>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {stats?.recentUsers?.length > 0 ? (
              stats.recentUsers.map(user => (
                <RecentUserRow key={user._id} user={user} />
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">No recent users</p>
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Payments</h2>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {stats?.recentPayments?.length > 0 ? (
              stats.recentPayments.map(payment => (
                <RecentPaymentRow key={payment._id} payment={payment} />
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">No recent payments</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;