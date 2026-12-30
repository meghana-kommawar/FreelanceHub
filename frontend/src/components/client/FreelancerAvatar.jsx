import { useEffect, useState } from 'react'
import clientPortalApi from '../../services/clientPortalApi.js'

export default function FreelancerAvatar({ freelancer, large = false }) {
  const [avatar, setAvatar] = useState({ key: '', url: '' })
  const key = `${freelancer?._id || ''}:${freelancer?.profileImageUpdatedAt || ''}`
  const initials = (freelancer?.name || 'Freelancer')
    .split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!freelancer?._id || !freelancer.profileImageUpdatedAt) return undefined
    clientPortalApi.get(`/freelancers/${freelancer._id}/avatar`, { responseType: 'blob' })
      .then(({ data }) => {
        if (!active) return
        objectUrl = URL.createObjectURL(data)
        setAvatar({ key, url: objectUrl })
      }).catch(() => null)
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [freelancer?._id, freelancer?.profileImageUpdatedAt, key])

  const className = `client-avatar${large ? ' client-avatar--large' : ''}`
  const imageUrl = avatar.key === key ? avatar.url : ''
  return imageUrl
    ? <img className={`${className} client-avatar--image`} src={imageUrl} alt="" />
    : <span className={className}>{initials}</span>
}
