import { ProtectedLink } from '@/components/auth/ProtectedLink'
import { FollowButton } from '@/components/ui/button/FollowButton'
import { Avatar } from '@/components/ui/display/Avatar'
import { UserProps } from './UserPanel'

interface Props {
  user: UserProps
  onOpen?: () => void
}

export function UserList({ user, onOpen }: Props) {
  return (
    <li key={user.id} className="flex items-center gap-3 px-4 py-3">
      <ProtectedLink
        href={`/users/${user.id}`}
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <Avatar imageUrl={user.imageUrl} size="md" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold text-gray-800">{user.name}</span>
          <span className="text-xs text-gray-400">{user.stats}</span>
        </div>
      </ProtectedLink>
      <FollowButton userId={user.id} initialFollowing={user.following} />
    </li>
  )
}
