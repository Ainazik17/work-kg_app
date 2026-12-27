// Три главных направления — первое, что видит человек на главной
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { BriefcaseBusiness, ChevronRight, Users, Wrench } from 'lucide-react'
import { haptic } from '../../ui/wk'

const ITEMS = [
	{ to: '/search?type=job', title: 'Ищу работу', sub: 'Вакансии от работодателей', icon: BriefcaseBusiness, bg: 'var(--ink)' },
	{ to: '/search?type=worker', title: 'Ищу сотрудника', sub: 'Резюме тех, кто ищет работу', icon: Users, bg: 'var(--ok)' },
	{ to: '/services', title: 'Ищу мастера', sub: 'Услуги и разовые работы', icon: Wrench, bg: 'var(--gig)' },
]

export const Directions: React.FC = () => {
	const navigate = useNavigate()
	return (
		<nav className='wk-directions' aria-label='Что вы ищете'>
			{ITEMS.map(({ to, title, sub, icon: Icon, bg }) => (
				<button
					key={to}
					type='button'
					className='wk-direction'
					onClick={() => {
						haptic.impact('medium')
						navigate(to)
					}}
				>
					<span className='wk-direction__icon' style={{ background: bg }}>
						<Icon size={26} strokeWidth={1.8} />
					</span>
					<span className='flex-1 min-w-0'>
						<span className='wk-direction__title block'>{title}</span>
						<span className='wk-direction__sub block'>{sub}</span>
					</span>
					<ChevronRight size={22} strokeWidth={1.8} style={{ color: 'var(--muted)', flexShrink: 0 }} />
				</button>
			))}
		</nav>
	)
}
