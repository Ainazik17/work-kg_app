// Карточка исполнителя «Мои услуги»
import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../../../App'
import { useContactOfferAuthorMutation, useGetOfferQuery, useMarkContactedMutation } from '../../store/store'
import { ContactButtons } from '../../ui/ContactButtons'
import { ReportButton } from '../../ui/ReportButton'
import { Avatar, Button, EmptyState, FactTiles, Loader, Perk, ScreenHeader, StatusPill, payText } from '../../ui/wk'
import { PhotoRow } from './GigPage'
import { isMasked } from '../../ui/contact'

const OfferPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const { id } = useParams()
	const { showToast } = useToast()
	const { data: o, isLoading, isError } = useGetOfferQuery({ id: Number(id), tid: telegramId })
	const [contactAuthor] = useContactOfferAuthorMutation()
	const [markContacted] = useMarkContactedMutation()

	if (isLoading) return <Loader />
	if (isError || !o)
		return (
			<div className='wk-screen'>
				<ScreenHeader title='Исполнитель' onBack={() => navigate(-1)} />
				<EmptyState emoji='🔍' title='Карточка не найдена' />
			</div>
		)

	const locked = !o.mine && (o.contactsOpen === undefined ? isMasked(o.phone) : !o.contactsOpen)

	return (
		<div className='wk-screen wk-enter text-left' style={{ paddingBottom: 170 }}>
			<ScreenHeader
				title='Исполнитель'
				onBack={() => navigate(-1)}
				right={!o.mine ? <ReportButton telegramId={telegramId} targetType='SERVICE' targetId={o.id} toast={showToast} /> : undefined}
			/>
			<div className='flex items-center' style={{ gap: 16 }}>
				<Avatar name={o.name} size={72} />
				<div>
					<h1 className='wk-h1' style={{ fontSize: 26 }}>
						{o.name}
					</h1>
					{o.title && (
						<div style={{ marginTop: 4, fontWeight: 600 }}>
							{o.title}
						</div>
					)}
					<div className='wk-meta' style={{ marginTop: 4 }}>
						{[o.district, o.cityName].filter(Boolean).join(' · ')}
					</div>
				</div>
			</div>

			{(o.categoryTitle || o.rating != null) && (
				<div className='flex flex-wrap gap-2' style={{ marginTop: 14 }}>
					{o.categoryTitle && <StatusPill tone='brand'>{o.categoryTitle}</StatusPill>}
					{o.rating != null && (
						<StatusPill tone='ok'>
							★ {String(o.rating).replace('.', ',')} · {o.reviewsCount} {o.reviewsCount === 1 ? 'отзыв' : 'отзывов'}
						</StatusPill>
					)}
				</div>
			)}

			<h3 className='wk-h3' style={{ marginTop: 24, marginBottom: 12 }}>
				Что умеет
			</h3>
			<div className='wk-chipwrap'>
				{o.skills.map((s) => (
					<Perk key={s}>{s}</Perk>
				))}
			</div>

			<div style={{ marginTop: 20 }}>
				<FactTiles
					items={[
						{ label: 'Цена', value: payText(o.price, o.priceUnit) },
						{ label: 'Свободен', value: [o.days.join(', '), o.scheduleNote].filter(Boolean).join(', ') },
						{ label: 'Город', value: o.cityName },
					]}
				/>
			</div>

			{o.about && (
				<>
					<h3 className='wk-h3' style={{ marginTop: 28, marginBottom: 10 }}>
						{o.title ? 'Описание' : 'О себе'}
					</h3>
					<div className='wk-body' style={{ whiteSpace: 'pre-wrap' }}>
						{o.about}
					</div>
				</>
			)}

			{o.experience && (
				<>
					<h3 className='wk-h3' style={{ marginTop: 28, marginBottom: 10 }}>
						Опыт работы
					</h3>
					<div className='wk-body' style={{ whiteSpace: 'pre-wrap' }}>
						{o.experience}
					</div>
				</>
			)}

			{!!o.photos?.length && (
				<>
					<h3 className='wk-h3' style={{ marginTop: 28, marginBottom: 0 }}>
						Фото работ
					</h3>
					<PhotoRow photos={o.photos} />
				</>
			)}

			<div className='wk-bottombar'>
				<div className='wk-bottombar__inner'>
					{o.mine ? (
						<Button variant='ink' block onClick={() => navigate('/offer/edit')}>
							Редактировать
						</Button>
					) : locked ? (
						<Button variant='red' block onClick={() => navigate('/subscription')}>
							Открыть контакты · PRO
						</Button>
					) : (
						<ContactButtons
							phone={o.phone}
							telegramUsername={o.telegramUsername}
							waText={`Здравствуйте, ${o.name}! Нашёл(ла) ваши услуги в Work KG`}
							whom='исполнителю'
							toast={showToast}
							relay={async () => (await contactAuthor({ id: o.id, tid: telegramId }).unwrap()).sent}
							onContact={(channel) => markContacted({ kind: 'offers', id: o.id, tid: telegramId, channel })}
						/>
					)}
					{locked && <p className='wk-note'>Контакты исполнителя доступны с PRO</p>}
				</div>
			</div>
		</div>
	)
}

export default OfferPage
