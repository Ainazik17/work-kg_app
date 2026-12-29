// Видео на главном экране — последнее добавленное в админке (сейчас это инструкция). Играет прямо здесь.
// Видео нет или оно закрыто тарифом — ничего не показываем.
import React from 'react'
import { useGetLatestVideoQuery } from '../../store/store'
import { YouTubePlayer } from './YouTubePlayer'

/** «1 серия бесплатно» / «3 серии бесплатно»; нет бесплатных — пустая строка */
export const freeEpisodesText = (n?: number) => {
	if (!n) return ''
	const m10 = n % 10
	const m100 = n % 100
	const word = m10 === 1 && m100 !== 11 ? 'серия' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'серии' : 'серий'
	return `${n} ${word} бесплатно`
}

export const HomeVideo: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const { data: video } = useGetLatestVideoQuery(telegramId, { skip: !telegramId })
	if (!video || video.locked || (!video.youtubeId && !video.videoUrl)) return null
	return (
		<div className='wk-panel' style={{ padding: 0, marginTop: 16, overflow: 'hidden' }}>
			<div style={{ position: 'relative', aspectRatio: '16/9', background: '#000' }}>
				{video.youtubeId ? (
					<YouTubePlayer key={video.id} videoId={video.youtubeId} poster={video.thumbnailUrl} />
				) : (
					<video
						key={video.id}
						src={video.videoUrl!}
						poster={video.thumbnailUrl || undefined}
						controls
						playsInline
						controlsList='nodownload'
						style={{ width: '100%', height: '100%', display: 'block' }}
					/>
				)}
			</div>
			<div style={{ padding: '12px 16px 14px', fontWeight: 700 }}>{video.title}</div>
		</div>
	)
}
