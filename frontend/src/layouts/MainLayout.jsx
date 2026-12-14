
import { Outlet } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'

function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">

      <Navbar />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-gray-900 text-white p-6 text-center">
        <p>© 2026 ShopSphere. All rights reserved.</p>
      </footer>

    </div>
  )
}

export default MainLayout
