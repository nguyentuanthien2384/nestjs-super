import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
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
import { useI18n } from './lib/i18n'
import CartPage from './pages/CartPage'
import ChatPage from './pages/ChatPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import OauthPage from './pages/OauthPage'
import OrdersPage from './pages/OrdersPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import UploadPage from './pages/UploadPage'

function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-stone-200 bg-white px-6 py-16 text-center">
      <p className="text-5xl font-extrabold text-orange-600">404</p>
      <h1 className="mt-2 text-xl font-bold text-stone-900">{t('notFound.title')}</h1>
      <p className="mt-1 text-sm text-stone-500">{t('notFound.desc')}</p>
      <Link
        to="/"
        className="mt-6 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
      >
        {t('common.backHome')}
      </Link>
    </div>
  )
}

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
                  <Route path="*" element={<NotFoundPage />} />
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
              </Routes>
            </CartProvider>
          </RealtimeProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
)
