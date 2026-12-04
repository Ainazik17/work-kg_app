// «Пожаловаться» на вакансию, анкету, задание, услугу или компанию: иконка-флажок в шапке карточки
// и шторка с причинами. Жалоба уходит модератору (раздел «Модерация» в админке); автор не узнает, кто пожаловался.
import React, { useState } from 'react'
import { Flag } from 'lucide-react'
import { Button, IconButton, Sheet, SheetOption } from './wk'
import { ComplaintReason, ComplaintTarget, useSendComplaintMutation } from '../store/store'

const REASONS: { code: ComplaintReason; icon: string; title: string; subtitle?: string }[] = [
	{ code: 'FRAUD', icon: '🚨', title: 'Мошенничество', subtitle: 'Обман, подозрительная схема' },
	{ code: 'PREPAYMENT', icon: '💸', title: 'Просят предоплату', subtitle: 'За обучение, форму, оформление' },
	{ code: 'FAKE', icon: '🤥', title: 'Недостоверная информация', subtitle: 'Не та зарплата, адрес, условия' },
	{ code: 'SPAM', icon: '📢', title: 'Спам или дубль' },
	{ code: 'OFFENSIVE', icon: '🤬', title: 'Оскорбления, непристойное' },
	{ code: 'OTHER', icon: '✏️', title: 'Другое' },
]

export const ReportButton: React.FC<{
	telegramId: number
	targetType: ComplaintTarget
	targetId: number
	glass?: boolean
	toast: (text: string, type?: 'success' | 'error' | 'info') => void
}> = ({ telegramId, targetType, targetId, glass, toast }) => {
	const [open, setOpen] = useState(false)
	const [reason, setReason] = useState<ComplaintReason | null>(null)
	const [text, setText] = useState('')
	const [send, { isLoading }] = useSendComplaintMutation()

	const close = () => {
		setOpen(false)
		setReason(null)
		setText('')
	}

	const submit = async () => {
		if (!reason) return
		try {
			const r = await send({ tid: telegramId, targetType, targetId, reason, text: text.trim() || undefined }).unwrap()
			toast(r.message, r.accepted ? 'success' : 'info')
			close()
		} catch (e: any) {
			toast(e?.data?.message || 'Не удалось отправить. Попробуйте ещё раз', 'error')
		}
	}

	return (
		<>
			<IconButton glass={glass} label='Пожаловаться' onClick={() => setOpen(true)}>
				<Flag size={19} strokeWidth={1.8} />
			</IconButton>
			<Sheet open={open} onClose={close} title='Пожаловаться' subtitle='Модератор проверит. Автор не узнает, кто пожаловался.'>
				<div className='flex flex-col' style={{ gap: 8 }}>
					{REASONS.map((r) => (
						<SheetOption
							key={r.code}
							icon={r.icon}
							title={r.title}
							subtitle={r.subtitle}
							selected={reason === r.code}
							onClick={() => setReason(r.code)}
						/>
					))}
				</div>
				{reason && (
					<>
						<textarea
							className='wk-input'
							style={{ marginTop: 12 }}
							value={text}
							onChange={(e) => setText(e.target.value)}
							placeholder={reason === 'OTHER' ? 'Опишите, что не так' : 'Подробности (необязательно)'}
							maxLength={1000}
						/>
						<div style={{ marginTop: 12 }}>
							<Button variant='red' block loading={isLoading} disabled={reason === 'OTHER' && !text.trim()} onClick={submit}>
								Отправить жалобу
							</Button>
						</div>
					</>
				)}
			</Sheet>
		</>
	)
}
