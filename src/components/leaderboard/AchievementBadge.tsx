import type { Achievement } from '../../types/game'

export function AchievementBadge({ achievement }: { achievement: Achievement }) {
  return (
    <span
      className="chip"
      style={{
        color: achievement.color,
        borderColor: `${achievement.color}66`,
        background: `${achievement.color}14`,
      }}
      title={achievement.description}
    >
      {achievement.label}
    </span>
  )
}
