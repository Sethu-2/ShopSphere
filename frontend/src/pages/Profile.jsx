
import { useEffect, useState } from 'react'
import { User, Mail, Shield, Calendar } from 'lucide-react'
import api from '../services/api'

function Profile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Fetch logged-in user's profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/users/profile')

        setProfile(response.data.user)
      } catch (error) {
        setError(
          error.response?.data?.message ||
          'Unable to load your profile.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500">
        Loading your profile...
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-600">{error}</p>
      </div>
    )
  }

  if (!profile) {
    return null
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">

      <h1 className="text-3xl font-bold mb-2">
        My Account
      </h1>

      <p className="text-gray-500 mb-8">
        View your account information.
      </p>

      <div className="bg-white border rounded-xl p-6 md:p-8">

        {/* Profile Header */}
        <div className="flex items-center gap-4 mb-8">

          <div className="bg-blue-100 text-blue-600 p-4 rounded-full">
            <User size={32} />
          </div>

          <div>
            <h2 className="text-xl font-bold">
              {profile.name}
            </h2>

            <p className="text-gray-500 text-sm">
              {profile.email}
            </p>
          </div>

        </div>

        {/* Account Information */}
        <div className="space-y-6">

          <div>
            <p className="text-sm text-gray-500 mb-2">
              Full Name
            </p>

            <div className="flex items-center gap-3 border rounded-lg p-3">
              <User size={18} className="text-gray-400" />

              <span>{profile.name}</span>
            </div>
          </div>

          <div>
            <p className="text-sm text-gray-500 mb-2">
              Email Address
            </p>

            <div className="flex items-center gap-3 border rounded-lg p-3">
              <Mail size={18} className="text-gray-400" />

              <span>{profile.email}</span>
            </div>
          </div>

          <div>
            <p className="text-sm text-gray-500 mb-2">
              Account Role
            </p>

            <div className="flex items-center gap-3 border rounded-lg p-3">
              <Shield size={18} className="text-gray-400" />

              <span className="capitalize">
                {profile.role}
              </span>
            </div>
          </div>

          <div>
            <p className="text-sm text-gray-500 mb-2">
              Account Created
            </p>

            <div className="flex items-center gap-3 border rounded-lg p-3">
              <Calendar size={18} className="text-gray-400" />

              <span>
                {new Date(profile.createdAt).toLocaleDateString('en-IN')}
              </span>
            </div>
          </div>

        </div>

      </div>

    </div>
  )
}

export default Profile
