// «Ищу мастера»: специалисты с услугами и разовые работы, с фильтром по категориям из админки
import React, { useContext } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { LocationContext } from '../../../App'
import { useGetGigsQuery, useGetListingCategoriesQuery, useGetOffersQuery } from '../../store/store'
import { Button, Chip, EmptyState, GigRow, JobCard, Panel, ScreenHeader, Skeleton, Tabs, distanceText, gigDayLabel, gigTime, payText } from '../../ui/wk'

type Tab = 'masters' | 'gigs'

const ServicesPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const [params, setParams] = useSearchParams()
	const { location: loc } = useContext(LocationContext)
	const tab: Tab = params.get('tab') === 'gigs' ? 'gigs' : 'masters'
	const category = params.get('category') || ''
	const { data: cats } = useGetListingCategoriesQuery()
	const offers = useGetOffersQuery({ tid: telegramId }, { skip: tab !== 'masters', refetchOnMountOrArgChange: 30 })
	const gigs = useGetGigsQuery(
		{ tid: telegramId, lat: loc?.lat, lon: loc?.lng, days: 60 },
		{ skip: tab !== 'gigs', refetchOnMountOrArgChange: 30 },
	)
	const source = tab === 'masters' ? offers : gigs
	const fits = (x: { category?: string | null }) => !category || x.category === category
	const masterList = (offers.data || []).filter(fits)
	const gigList = (gigs.data || []).filter(fits)
	const empty = tab === 'masters' ? masterList.length === 0 : gigList.length === 0

	const go = (next: { tab?: Tab; category?: string }) => {
		const p: Record<string, string> = { tab: next.tab || tab }
		if (next.category) p.category = next.category
		setParams(p, { replace: true })
	}

	return (
		<div className='wk-screen wk-enter text-left'>
			<ScreenHeader
				title='Мастера и разовые работы'
				subtitle={
					tab === 'masters'
						? 'Выберите, кто нужен, и свяжитесь с мастером.'
						: 'Выберите задание и свяжитесь с заказчиком.'
				}
				onBack={() => navigate(-1)}
			/>
			<Tabs
				value={tab}
				onChange={(v) => go({ tab: v as Tab })}
				items={[
					{ value: 'masters', label: 'Мастера' },
					{ value: 'gigs', label: 'Разовые работы' },
				]}
			/>

			<div className='wk-chiprow' style={{ marginTop: 16 }}>
				<Chip active={!category} onClick={() => go({})}>
					Все
				</Chip>
				{(tab === 'masters' ? cats?.service : cats?.gig)?.map((c) => (
					<Chip key={c.code} active={category === c.code} onClick={() => go({ category: c.code })}>
						{c.title}
					</Chip>
				))}
			</div>

			<Button
				variant='line'
				block
				style={{ margin: '16px 0' }}
				onClick={() => navigate(tab === 'masters' ? '/gig/new' : '/offer/edit')}
			>
				<Plus size={18} strokeWidth={2} />
				{tab === 'masters' ? 'Описать свою задачу' : 'Предложить свои услуги'}
			</Button>

			{source.isLoading ? (
				<div className='wk-stack'>
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} height={128} />
					))}
				</div>
			) : source.isError ? (
				<Panel className='text-center'>
					<div className='wk-sub'>Не удалось загрузить. Проверьте интернет</div>
					<Button size='sm' variant='ink' style={{ marginTop: 12 }} onClick={() => source.refetch()}>
						Повторить
					</Button>
				</Panel>
			) : empty ? (
				<EmptyState
					emoji={tab === 'masters' ? '🛠' : '⚡'}
					title={tab === 'masters' ? 'Мастеров пока нет' : 'Заданий пока нет'}
					text={category ? 'Выберите другую категорию или нажмите «Все»' : 'Загляните чуть позже'}
				/>
			) : tab === 'masters' ? (
				<div className='wk-stack'>
					{masterList.map((o) => (
						<JobCard
							key={o.id}
							avatar
							logoName={o.name}
							title={o.title || o.name}
							company={<span className='truncate'>{o.title ? o.name : o.skills.join(', ')}</span>}
							salary={payText(o.price, o.priceUnit)}
							meta={[o.categoryTitle, o.district || o.cityName, o.days.join(', ')]}
							onClick={() => navigate(`/offer/${o.id}`)}
						/>
					))}
				</div>
			) : (
				<div className='wk-panel wk-gigs' style={{ padding: '0 18px' }}>
					{gigList.map((g) => (
						<GigRow
							key={g.id}
							time={gigTime(g.timeText)}
							day={gigDayLabel(g.workDate)}
							title={g.title}
							urgent={g.urgent}
							sub={[g.categoryTitle, distanceText(g.distanceKm) || g.cityName].filter(Boolean).join(' · ')}
							pay={payText(g.pay)}
							onClick={() => navigate(`/gig/${g.id}`)}
						/>
					))}
				</div>
			)}
		</div>
	)
}

export default ServicesPage
