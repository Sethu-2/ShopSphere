import { Link, Outlet } from 'react-router-dom'

function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-4 py-8 sm:justify-center sm:py-12">
      <Link
        to="/"
        className="mb-8 text-lg font-semibold tracking-tight text-ink"
      >
        ShopSphere
      </Link>

      <div className="panel w-full max-w-md p-6 sm:p-8">
        <Outlet />
      </div>
    </div>
  )
}

export default AuthLayout
