// Техподдержка WORK KG: категории, FAQ, мои обращения, новое обращение с фото/видео, переписка, оценка.
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../../../App'
import {
	useCreateSupportTicketMutation,
	useGetSupportInfoQuery,
	useGetSupportTicketQuery,
	useGetSupportTicketsQuery,
	useRateSupportTicketMutation,
	useReopenSupportTicketMutation,
	useReplySupportTicketMutation,
	useUploadSupportFileMutation,
} from '../../store/store'
import { SupportCategory, SupportStatus } from '../../../types'
import { Button, EmptyState, haptic, Loader, Panel, ScreenHeader, SectionHead, SheetOption, StatusPill } from '../../ui/wk'
import { useFreeMode } from '../../lib/freeMode'
import { StarInput } from '../../ui/stars'

const tg = (window as any).Telegram?.WebApp

const STATUS: Record<SupportStatus, { label: string; tone: 'warn' | 'gig' | 'brand' | 'muted' | 'ok' }> = {
	NEW: { label: '🟡 Новое', tone: 'warn' },
	IN_PROGRESS: { label: '🔵 В обработке', tone: 'gig' },
	WAITING_USER: { label: '🟠 Ждём вашего ответа', tone: 'brand' },
	RESOLVED: { label: '🟢 Решено', tone: 'ok' },
	REJECTED: { label: '🔴 Отклонено', tone: 'muted' },
}

// freeA — ответ в бесплатном режиме; paidOnly — вопрос только при включённых тарифах
const FAQ: { q: string; a: string; freeA?: string; paidOnly?: boolean }[] = [
	{
		q: 'Оплатил PRO, но он не включился',
		paidOnly: true,
		a: 'PRO включается автоматически после подтверждения оплаты, обычно за 1–2 минуты. Откройте раздел PRO — там видно статус платежа. Если прошло больше 15 минут, создайте обращение «Проблема с оплатой тарифа» и приложите скриншот чека.',
	},
	{
		q: 'Где мои бонусные баллы?',
		a: 'Профиль → «Мои баллы». Подарочные баллы (за PRO, регистрацию, задания) тратятся на поднятие анкеты: 100 баллов = 24 часа в ТОП. Реферальные (10% с оплат друзей) можно вывести на карту.',
		freeA: 'Профиль → «Мои баллы». Подарочные баллы (за регистрацию и задания) тратятся на поднятие анкеты: 100 баллов = 24 часа в ТОП. Реферальные можно вывести на карту.',
	},
	{
		q: 'Почему нельзя вывести баллы?',
		a: 'Выводятся только реферальные баллы, минимум 1 000 (100 сом). Свежие реферальные баллы становятся доступны через 14 дней после оплаты друга. Подарочные баллы не выводятся.',
	},
	{
		q: 'Вывод на проверке — что это значит?',
		a: 'Крупные и необычные выводы проверяет сотрудник, обычно до 24 часов. Если вывод отклонят, баллы вернутся на баланс.',
	},
	{
		q: 'Как разместить вакансию?',
		a: 'Нажмите «+» внизу экрана → «Вакансия», заполните форму и опубликуйте. Вакансия появится в поиске и в Telegram-боте.',
	},
]

const fmt = (s: string) =>
	new Date(s).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const openTelegram = (contact?: string | null) => {
	if (!contact) return
	const url = `https://t.me/${contact.replace(/^@/, '').replace(/\s/g, '')}`
	if (tg?.openTelegramLink) tg.openTelegramLink(url)
	else window.open(url, '_blank')
}

// ---------- Главная поддержки ----------
export const SupportPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const { data: info, isLoading } = useGetSupportInfoQuery(telegramId)
	const { data: tickets = [] } = useGetSupportTicketsQuery(telegramId)
	const freeMode = useFreeMode(telegramId)
	const [open, setOpen] = useState<number | null>(null)

	if (isLoading) return <Loader />

	return (
		<div className='wk-screen wk-enter text-left'>
			<ScreenHeader title='Техподдержка' subtitle={info?.responseTime} onBack={() => navigate(-1)} />

			{tickets.length > 0 && (
				<>
					<SectionHead title='Мои обращения' />
					<div className='wk-stack'>
						{tickets.map((t) => (
							<SheetOption
								key={t.id}
								icon={t.unread ? '💬' : '📄'}
								iconBg={t.unread ? 'var(--brand-soft)' : 'var(--track)'}
								title={
									<span className='flex items-center gap-2'>
										№{t.id} · {t.categoryTitle}
									</span>
								}
								subtitle={
									<>
										<StatusPill tone={STATUS[t.status].tone}>{STATUS[t.status].label}</StatusPill>{' '}
										{t.unread ? <b>Новый ответ</b> : t.preview}
									</>
								}
								onClick={() => navigate(`/support/${t.id}`)}
							/>
						))}
					</div>
				</>
			)}

			<SectionHead title='С чем нужна помощь?' />
			<div className='wk-stack'>
				{info?.categories.map((c) => (
					<SheetOption
						key={c.code}
						icon={c.emoji}
						title={c.title}
						onClick={() => navigate(`/support/new/${c.code}`)}
					/>
				))}
			</div>

			<SectionHead title='Частые вопросы' />
			<Panel className='space-y-3'>
				{FAQ.filter((f) => !freeMode || !f.paidOnly).map((f, i) => (
					<div key={i}>
						<button
							type='button'
							className='flex items-center justify-between w-full text-left'
							style={{ fontWeight: 600, gap: 12 }}
							onClick={() => {
								haptic.select()
								setOpen(open === i ? null : i)
							}}
						>
							<span>{f.q}</span>
							<span style={{ color: 'var(--ink2)' }}>{open === i ? '−' : '+'}</span>
						</button>
						{open === i && (
							<div className='wk-xs' style={{ marginTop: 6 }}>
								{(freeMode && f.freeA) || f.a}
							</div>
						)}
					</div>
				))}
			</Panel>

			{info?.telegramUsername && (
				<div className='wk-xs text-center' style={{ marginTop: 18 }}>
					Срочно?{' '}
					<span
						style={{ textDecoration: 'underline', cursor: 'pointer' }}
						onClick={() => openTelegram(info.telegramUsername)}
					>
						Написать в Telegram
					</span>
				</div>
			)}
		</div>
	)
}

// ---------- Вложения ----------
type Pending = { key: string; url: string; kind: 'IMAGE' | 'VIDEO' }

const useAttachments = (telegramId: number) => {
	const { showToast } = useToast()
	const [upload] = useUploadSupportFileMutation()
	const [files, setFiles] = useState<Pending[]>([])
	const [uploading, setUploading] = useState(false)
	const input = useRef<HTMLInputElement>(null)

	const pick = () => input.current?.click()
	const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const list = Array.from(e.target.files || [])
		e.target.value = ''
		if (!list.length) return
		if (files.length + list.length > 5) return showToast('Не больше 5 файлов', 'error')
		setUploading(true)
		try {
			for (const f of list) {
				const res = await upload({ tid: telegramId, file: f }).unwrap()
				setFiles((p) => [...p, res])
			}
		} catch (err: any) {
			showToast(err?.data?.message || 'Не удалось загрузить файл', 'error')
		} finally {
			setUploading(false)
		}
	}
	const remove = (key: string) => setFiles((p) => p.filter((f) => f.key !== key))
	const reset = () => setFiles([])

	const inputEl = (
		<input ref={input} type='file' accept='image/*,video/*' multiple hidden onChange={onChange} />
	)
	return { files, uploading, pick, remove, reset, inputEl }
}

const AttachmentStrip: React.FC<{ files: Pending[]; onRemove?: (k: string) => void }> = ({ files, onRemove }) =>
	files.length ? (
		<div className='flex flex-wrap' style={{ gap: 8, marginTop: 10 }}>
			{files.map((f) => (
				<div key={f.key} className='relative' style={{ width: 72, height: 72 }}>
					{f.kind === 'IMAGE' ? (
						<img src={f.url} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />
					) : (
						<div
							className='flex items-center justify-center'
							style={{ width: 72, height: 72, borderRadius: 12, background: 'var(--track)', fontSize: 26 }}
						>
							🎬
						</div>
					)}
					{onRemove && (
						<button
							type='button'
							onClick={() => onRemove(f.key)}
							className='absolute'
							style={{
								top: -6,
								right: -6,
								width: 22,
								height: 22,
								borderRadius: 11,
								background: 'var(--ink)',
								color: 'var(--card)',
								fontSize: 13,
							}}
						>
							×
						</button>
					)}
				</div>
			))}
		</div>
	) : null

// ---------- Новое обращение ----------
export const SupportNewPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const { category } = useParams<{ category: SupportCategory }>()
	const { showToast } = useToast()
	const { data: info } = useGetSupportInfoQuery(telegramId)
	const [create, { isLoading }] = useCreateSupportTicketMutation()
	const [text, setText] = useState('')
	const att = useAttachments(telegramId)
	const cat = info?.categories.find((c) => c.code === category)

	const submit = async () => {
		if (text.trim().length < 5) return showToast('Опишите проблему подробнее', 'error')
		try {
			const t = await create({
				tid: telegramId,
				category: category as SupportCategory,
				description: text.trim(),
				attachmentKeys: att.files.map((f) => f.key),
			}).unwrap()
			haptic.notify('success')
			showToast(`Обращение №${t.id} принято`, 'success')
			navigate(`/support/${t.id}`, { replace: true })
		} catch (e: any) {
			showToast(e?.data?.message || 'Не удалось отправить обращение', 'error')
		}
	}

	return (
		<div className='wk-screen wk-enter text-left'>
			<ScreenHeader
				title={cat ? `${cat.emoji} ${cat.title}` : 'Новое обращение'}
				subtitle='Опишите, что случилось. Если есть — приложите скриншот или видео, так мы поможем быстрее.'
				onBack={() => navigate(-1)}
			/>
			<div className='wk-field'>
				<label className='wk-label'>Описание проблемы</label>
				<textarea
					className='wk-input'
					value={text}
					maxLength={4000}
					onChange={(e) => setText(e.target.value)}
					placeholder='Например: оплатил PRO на 3 месяца в 14:20 через MBank, деньги списались, PRO не включился'
				/>
			</div>
			{att.inputEl}
			<Button variant='line' block loading={att.uploading} onClick={att.pick}>
				📎 Прикрепить фото или видео
			</Button>
			<AttachmentStrip files={att.files} onRemove={att.remove} />
			<Button variant='red' block style={{ marginTop: 18 }} loading={isLoading} disabled={att.uploading} onClick={submit}>
				Отправить обращение
			</Button>
			<p className='wk-note'>Мы увидим ваш ID, имя и телефон из профиля — повторять их не нужно.</p>
		</div>
	)
}

// ---------- Переписка ----------
export const SupportTicketPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const { id } = useParams<{ id: string }>()
	const { showToast } = useToast()
	const { data: t, isLoading, refetch } = useGetSupportTicketQuery(
		{ tid: telegramId, id: Number(id) },
		{ pollingInterval: 20000 },
	)
	const [reply, { isLoading: sending }] = useReplySupportTicketMutation()
	const [reopen, { isLoading: reopening }] = useReopenSupportTicketMutation()
	const [rate] = useRateSupportTicketMutation()
	const [text, setText] = useState('')
	const [stars, setStars] = useState(0)
	const att = useAttachments(telegramId)
	const bottom = useRef<HTMLDivElement>(null)

	useEffect(() => {
		bottom.current?.scrollIntoView({ block: 'end' })
	}, [t?.messages.length])

	if (isLoading || !t) return <Loader />

	const send = async () => {
		if (!text.trim() && !att.files.length) return
		try {
			await reply({ tid: telegramId, id: t.id, text: text.trim(), attachmentKeys: att.files.map((f) => f.key) }).unwrap()
			setText('')
			att.reset()
			haptic.impact('light')
		} catch (e: any) {
			showToast(e?.data?.message || 'Не удалось отправить', 'error')
		}
	}

	const doReopen = async () => {
		try {
			await reopen({ tid: telegramId, id: t.id }).unwrap()
			showToast('Обращение открыто повторно', 'success')
		} catch (e: any) {
			showToast(e?.data?.message || 'Не удалось открыть', 'error')
		}
	}

	const doRate = async (v: number) => {
		setStars(v)
		try {
			await rate({ tid: telegramId, id: t.id, rating: v }).unwrap()
			showToast('Спасибо за оценку!', 'success')
		} catch (e: any) {
			showToast(e?.data?.message || 'Не удалось сохранить оценку', 'error')
		}
	}

	const closed = t.status === 'RESOLVED' || t.status === 'REJECTED'

	return (
		<div className='wk-screen wk-enter text-left'>
			<ScreenHeader
				title={`Обращение №${t.id}`}
				subtitle={
					<>
						{t.categoryTitle} · <StatusPill tone={STATUS[t.status].tone}>{STATUS[t.status].label}</StatusPill>
					</>
				}
				onBack={() => navigate('/support')}
				right={
					<button className='wk-btn wk-btn--line wk-btn--xs' onClick={() => refetch()}>
						Обновить
					</button>
				}
			/>

			<div className='space-y-3'>
				{t.messages.map((m) =>
					m.author === 'SYSTEM' ? (
						<div key={m.id} className='wk-xs text-center'>
							{m.text} · {fmt(m.createdAt)}
						</div>
					) : (
						<div key={m.id} className='flex' style={{ justifyContent: m.author === 'USER' ? 'flex-end' : 'flex-start' }}>
							<div
								className='wk-panel'
								style={{
									maxWidth: '85%',
									padding: '10px 14px',
									background: m.author === 'USER' ? 'var(--brand-soft)' : undefined,
								}}
							>
								<div className='wk-xs' style={{ marginBottom: 4 }}>
									{m.authorName} · {fmt(m.createdAt)}
								</div>
								{m.text && <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.text}</div>}
								{m.attachments.map((a) =>
									a.url ? (
										a.kind === 'IMAGE' ? (
											<img
												key={a.id}
												src={a.url}
												onClick={() => tg?.openLink?.(a.url) ?? window.open(a.url!, '_blank')}
												style={{ marginTop: 8, maxWidth: '100%', borderRadius: 12, cursor: 'pointer' }}
											/>
										) : (
											<video key={a.id} src={a.url} controls style={{ marginTop: 8, maxWidth: '100%', borderRadius: 12 }} />
										)
									) : null,
								)}
							</div>
						</div>
					),
				)}
				<div ref={bottom} />
			</div>

			{t.canRate && (
				<Panel style={{ marginTop: 16 }}>
					<div className='wk-h3'>Оцените помощь поддержки</div>
					<div style={{ marginTop: 10 }}>
						<StarInput value={stars} onChange={doRate} label='Оценка поддержки' />
					</div>
				</Panel>
			)}
			{t.rating && !t.canRate && (
				<div className='wk-xs text-center' style={{ marginTop: 12 }}>
					Ваша оценка: {'★'.repeat(t.rating)}
				</div>
			)}

			{closed ? (
				t.canReopen && (
					<Button variant='line' block style={{ marginTop: 16 }} loading={reopening} onClick={doReopen}>
						Проблема осталась — открыть повторно
					</Button>
				)
			) : (
				<div style={{ marginTop: 16 }}>
					<textarea
						className='wk-input'
						style={{ minHeight: 80 }}
						value={text}
						maxLength={4000}
						onChange={(e) => setText(e.target.value)}
						placeholder={t.status === 'WAITING_USER' ? 'Оператор ждёт вашего ответа…' : 'Написать сообщение'}
					/>
					{att.inputEl}
					<AttachmentStrip files={att.files} onRemove={att.remove} />
					<div className='flex' style={{ gap: 8, marginTop: 10 }}>
						<Button variant='line' loading={att.uploading} onClick={att.pick}>
							📎
						</Button>
						<Button variant='red' block loading={sending} disabled={att.uploading} onClick={send}>
							Отправить
						</Button>
					</div>
				</div>
			)}
			{!t.messages.length && <EmptyState title='Сообщений пока нет' />}
		</div>
	)
}
