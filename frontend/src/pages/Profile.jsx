
import { useState } from 'react'
import { User, Mail, Phone, MapPin } from 'lucide-react'

function Profile() {
  const [profile, setProfile] = useState({
    name: 'Rahul',
    email: 'rahul@example.com',
    phone: '9876543210',
    address: 'Hyderabad, Telangana, India',
  })

  const handleChange = (e) => {
    const { name, value } = e.target

    setProfile((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    console.log('Updated profile:', profile)
    alert('Profile update UI tested successfully!')
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">

      <h1 className="text-3xl font-bold mb-2">
        My Account
      </h1>

      <p className="text-gray-500 mb-8">
        Manage your personal information.
      </p>

      <div className="bg-white border rounded-xl p-6 md:p-8">

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-blue-100 text-blue-600 p-4 rounded-full">
            <User size={32} />
          </div>

          <div>
            <h2 className="text-xl font-bold">{profile.name}</h2>
            <p className="text-gray-500 text-sm">{profile.email}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label className="block text-sm font-medium mb-2">
              Full Name
            </label>
            <div className="flex items-center border rounded-lg px-3">
              <User size={18} className="text-gray-400" />
              <input
                name="name"
                value={profile.name}
                onChange={handleChange}
                required
                className="w-full p-3 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Email Address
            </label>
            <div className="flex items-center border rounded-lg px-3">
              <Mail size={18} className="text-gray-400" />
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleChange}
                required
                className="w-full p-3 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Phone Number
            </label>
            <div className="flex items-center border rounded-lg px-3">
              <Phone size={18} className="text-gray-400" />
              <input
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleChange}
                className="w-full p-3 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Address
            </label>
            <div className="flex items-center border rounded-lg px-3">
              <MapPin size={18} className="text-gray-400" />
              <input
                name="address"
                value={profile.address}
                onChange={handleChange}
                className="w-full p-3 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            Save Changes
          </button>

        </form>
      </div>
    </div>
  )
}

export default Profile
