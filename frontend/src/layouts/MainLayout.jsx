import { Link, Outlet } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import { useAuth } from '../context/AuthContext'

function MainLayout() {
  const { isAuthenticated } = useAuth()

  const footerLink = 'text-sm text-muted hover:text-ink'

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Navbar />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="text-sm text-muted">
            © {new Date().getFullYear()} ShopSphere
          </p>

          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/products" className={footerLink}>
              Products
            </Link>
            <Link to="/cart" className={footerLink}>
              Cart
            </Link>
            {isAuthenticated && (
              <>
                <Link to="/orders" className={footerLink}>
                  Orders
                </Link>
                <Link to="/profile" className={footerLink}>
                  Account
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default MainLayout
