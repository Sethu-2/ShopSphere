
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageState from '../components/ui/PageState'
import DataList from '../components/ui/DataList'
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
    return <PageState kind="loading" message="Loading your profile..." />
  }

  if (error) {
    return (
      <PageState
        kind="error"
        title="Could not load your profile"
        message={error}
      />
    )
  }

  if (!profile) {
    return null
  }

  return (
    <div className="page page-narrow">

      <h1 className="text-3xl font-semibold">
        Account
      </h1>

      <section className="panel mt-8 p-5 sm:p-6">

        <h2 className="text-lg font-semibold">
          Profile
        </h2>

        <DataList
          className="mt-2"
          items={[
            { label: 'Name', value: profile.name },
            { label: 'Email', value: profile.email },
            {
              label: 'Role',
              value: <span className="capitalize">{profile.role}</span>,
            },
            {
              label: 'Member since',
              value: new Date(profile.createdAt).toLocaleDateString('en-IN'),
            },
          ]}
        />

      </section>

      <Link to="/orders" className="btn btn-secondary mt-6">
        View your orders
      </Link>

    </div>
  )
}

export default Profile
