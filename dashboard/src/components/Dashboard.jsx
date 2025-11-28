import React from 'react';
import { useAuth } from '../context/useAuth'; // 🟢 FIXED: Changed import path
import AreaChartComponent from './charts/AreaChart';
import BarChartComponent from './charts/BarChart';
import PieChartComponent from './charts/PieChart';
import LineChartComponent from './charts/LineChart';
import RadarChartComponent from './charts/RadarChart';
import GaugeChart from './charts/GaugeChart';
import BubbleChart from './charts/BubbleChart';
import TreeMapChart from './charts/TreeMap';
import StatsCard from './StatsCard';
import { mockStats } from '../data/mockData';
import IDUploadForm from './profile/IDUploadForm';

const Dashboard = () => {
  const { user } = useAuth();

  // Check if user is a tenant (student, government_worker, or family)
  const isTenant = user?.role && ['student', 'government_worker', 'family'].includes(user.role);
  const isLandlord = user?.role === 'landlord';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-semibold text-gray-800">Dashboard Overview</h1>
        <div className="text-sm text-gray-600">
          Welcome back, <span className="font-medium text-blue-600">{user?.name}</span>!
          <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
            {user?.role}
          </span>
        </div>
      </div>
      
      {/* ID Upload Section for Tenants - At the TOP for visibility */}
      {isTenant && (
        <div className="bg-white p-6 rounded-lg shadow-sm border-l-4 border-blue-500">
          <h2 className="text-lg font-medium text-gray-800 mb-4">📋 ID Verification Required</h2>
          <p className="text-gray-600 mb-4">
            Upload your ID proof document to start expressing interest in properties. 
            This is required before you can contact landlords.
          </p>
          <IDUploadForm />
        </div>
      )}

      {/* Quick Actions for Landlords */}
      {isLandlord && (
        <div className="bg-white p-6 rounded-lg shadow-sm border-l-4 border-green-500">
          <h2 className="text-lg font-medium text-gray-800 mb-4">🏠 Landlord Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button className="bg-blue-100 text-blue-800 p-4 rounded-lg hover:bg-blue-200 transition-colors">
              <div className="text-2xl mb-2">➕</div>
              <div className="font-medium">Add New Property</div>
              <div className="text-sm opacity-75">List a new rental</div>
            </button>
            <button className="bg-green-100 text-green-800 p-4 rounded-lg hover:bg-green-200 transition-colors">
              <div className="text-2xl mb-2">👀</div>
              <div className="font-medium">View Interests</div>
              <div className="text-sm opacity-75">See who's interested</div>
            </button>
            <button className="bg-purple-100 text-purple-800 p-4 rounded-lg hover:bg-purple-200 transition-colors">
              <div className="text-2xl mb-2">💰</div>
              <div className="font-medium">Subscription</div>
              <div className="text-sm opacity-75">Manage your plan</div>
            </button>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {mockStats.map((stat, index) => (
          <StatsCard 
            key={index}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            trend={stat.trend}
            icon={stat.icon}
          />
        ))}
      </div>
      
      {/* Charts - First Row */}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-medium text-gray-800 mb-4">Revenue Trends</h2>
          <AreaChartComponent />
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-medium text-gray-800 mb-4">Monthly Sales</h2>
          <BarChartComponent />
        </div>
      </div>
      
      {/* Charts - Second Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-medium text-gray-800 mb-4">Traffic Sources</h2>
          <PieChartComponent />
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-medium text-gray-800 mb-4">Conversion Rate</h2>
          <LineChartComponent />
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-medium text-gray-800 mb-4">Performance Metrics</h2>
          <RadarChartComponent />
        </div>
      </div>
      
      {/* Charts - Third Row (Fancy Charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <GaugeChart value={72} min={0} max={100} title="System Utilization" />
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <BubbleChart />
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <TreeMapChart />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;