import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import './index.css'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import AdminDashboardTab from './components/admin/AdminDashboardTab'
import AdminLayout from './components/admin/AdminLayout'
import AdminSectionGuard, { OrdersAdminRoute } from './components/admin/AdminSectionGuard'
import BrandsAdminTab from './components/admin/BrandsAdminTab'
import CategoriesAdminTab from './components/admin/CategoriesAdminTab'
import LanguagesAdminTab from './components/admin/LanguagesAdminTab'
import PermissionsAdminTab from './components/admin/PermissionsAdminTab'
import ProductsAdminTab from './components/admin/ProductsAdminTab'
import RolesAdminTab from './components/admin/RolesAdminTab'
import UsersAdminTab from './components/admin/UsersAdminTab'
import { AuthProvider } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { RealtimeProvider } from './contexts/RealtimeContext'
import { ToastProvider } from './contexts/ToastContext'
import CartPage from './pages/CartPage'
import ChatPage from './pages/ChatPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import OauthPage from './pages/OauthPage'
import OrderPaymentPage from './pages/OrderPaymentPage'
import OrdersPage from './pages/OrdersPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import UploadPage from './pages/UploadPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <RealtimeProvider>
            <CartProvider>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<HomePage />} />
                  <Route path="products/:productId" element={<ProductDetailPage />} />
                  <Route
                    path="cart"
                    element={
                      <ProtectedRoute>
                        <CartPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="orders"
                    element={
                      <ProtectedRoute>
                        <OrdersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="orders/payments/:paymentId"
                    element={
                      <ProtectedRoute>
                        <OrderPaymentPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="chat"
                    element={
                      <ProtectedRoute>
                        <ChatPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="upload" element={<UploadPage />} />
                  <Route path="login" element={<LoginPage />} />
                  <Route path="register" element={<RegisterPage />} />
                  <Route path="forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="oauth-google-callback" element={<OauthPage />} />
                </Route>

                {/* Dedicated Admin Portal */}
                <Route
                  path="admin"
                  element={
                    <ProtectedRoute fullScreen>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardTab />} />
                  <Route
                    path="products"
                    element={
                      <AdminSectionGuard section="products">
                        <ProductsAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="orders"
                    element={
                      <AdminSectionGuard section="orders">
                        <OrdersAdminRoute />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="brands"
                    element={
                      <AdminSectionGuard section="brands">
                        <BrandsAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="categories"
                    element={
                      <AdminSectionGuard section="categories">
                        <CategoriesAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="users"
                    element={
                      <AdminSectionGuard section="users">
                        <UsersAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="roles"
                    element={
                      <AdminSectionGuard section="roles">
                        <RolesAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="permissions"
                    element={
                      <AdminSectionGuard section="permissions">
                        <PermissionsAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="languages"
                    element={
                      <AdminSectionGuard section="languages">
                        <LanguagesAdminTab />
                      </AdminSectionGuard>
                    }
                  />
                  <Route
                    path="media"
                    element={
                      <AdminSectionGuard section="media">
                        <UploadPage embedded />
                      </AdminSectionGuard>
                    }
                  />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </CartProvider>
          </RealtimeProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
)
