'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Copy, Move, Palette, MousePointer2, Inbox, MessagesSquare, Users } from 'lucide-react'
import { BrowserMockup, WidgetPreview, SectionHeader, LiveWidgetDemo } from '@/components/landing'
import { openWalletLogin } from '@/lib/utils/walletAuth'
import s from './home.module.css'

export default function HomePage() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const copy = (az:string,en:string,ru:string) => locale==='az'?az:locale==='ru'?ru:en
  const [team,setTeam] = useState(true)
  const [widgetColor,setWidgetColor] = useState('#5040CE')
  const [widgetPosition,setWidgetPosition] = useState<'bottom-left'|'bottom-right'>('bottom-right')
  const colorPresets = ['#5040CE','#2563EB','#059669','#DC2626','#D97706','#EC4899']
  function start() {
    const enter = () => router.push('/'+locale+'/workspaces')
    if (localStorage.getItem('token')) return enter()
    openWalletLogin({locale,onSuccess:enter,onError:error=>{
      if(error==='popup_blocked') alert(t('auth.popupBlocked'))
    }})
  }
  const actions = [
    [MessagesSquare,copy('Aysel cavab verir','Aysel answers','Айсель отвечает'),
      copy('Aysel saytda müştərinin sualına cavab verir və uyğun variantları göstərir.','Aysel answers questions on your site and shows customers the options that fit.','Айсель отвечает на вопросы на сайте и показывает подходящие варианты.')],
    [Users,copy('Söhbətə qoşulun','Join the conversation','Подключайтесь к чату'),
      copy('Müştərinin gördüyü ekranı açın və növbəti addımı oxla göstərin.','See the same screen as your customer. Point to the next step or highlight a field.','Откройте экран клиента и укажите следующий шаг стрелкой или выделите поле.')],
    [Inbox,copy('Əlaqəni davam etdirin','Follow up','Оставайтесь на связи'),
      copy('Çatları və məktubları bir yerdə görün. Cavab gözləyənləri seçin.','Keep chats and email together. Filter for customers still waiting for a reply.','Читайте чаты и письма в одном месте. Посмотрите, кто еще ждет ответа.')]
  ] as const
  return <div className={s.page}>
    <section className={s.hero}>
      <div>
        <h1>{copy('Müştəriyə seçimdə','Help customers','Помогите клиенту')} <span>{copy('kömək edin.','choose.','с выбором.')}</span></h1>
        <p>{copy('Aysel saytınızda sualları cavablandırır. Lazım olanda söhbətə qoşulun və müştərinin ekranında nə edəcəyini göstərin.','Aysel answers questions on your website. When a customer needs a hand, join the chat and guide them on their screen.','Айсель отвечает на вопросы на сайте. Подключайтесь к чату и показывайте клиенту, что делать дальше, прямо на его экране.')}</p>
        <div className={s.links}>
          <button onClick={start}>{t('landing.hero.ctaPrimary')} <ArrowRight size={18}/></button>
          <a href="#demo">{t('landing.hero.ctaSecondary')}</a>
        </div>
      </div>
      <div className={s.example}>
        <div className={s.question}>{copy('Hansı paketi seçim?','Which plan should I choose?','Какой тариф выбрать?')}</div>
        <div className={s.answer} aria-live="polite">
          <img alt="" src="/aysel/aysel-portrait.webp" width="46" height="46"/>
          <div><strong>Aysel</strong>
            <p>{team?copy('Komandanız üçün 10 poçt qutusu olan paketi seçin.','For your team, pick the plan with 10 mailboxes.','Для команды подойдет тариф на 10 почтовых ящиков.'):copy('Tək işləyirsinizsə, bir poçt qutusu kifayətdir.','If you work solo, one mailbox is enough.','Если вы работаете один, хватит одного ящика.')}</p>
          </div>
        </div>
        <div className={s.choices}>
          {[false,true].map(group=><button key={String(group)} aria-pressed={team===group} onClick={()=>setTeam(group)}>
            <strong>{group?copy('Komanda','Team','Команда'):copy('Fərdi','Solo','Личный')}</strong>
            {group?copy('10 poçt qutusu','10 mailboxes','10 ящиков'):copy('1 poçt qutusu','1 mailbox','1 ящик')}
            {group===team&&<><Check size={20}/><span><MousePointer2 fill="currentColor" size={30}/>Aysel</span></>}
          </button>)}
        </div>
      </div>
    </section>
    <section className={s.steps}>
      {actions.map(([Icon,title,description])=><div key={title}><Icon/><h2>{title}</h2><p>{description}</p></div>)}
    </section>
    <section id="demo" className="bg-slate-50 dark:bg-gray-950 py-14 px-4 scroll-mt-16">
      <SectionHeader title={t('landing.demo.title')} description={t('landing.demo.description')}/>
      <div className="max-w-5xl mx-auto"><LiveWidgetDemo/></div>
    </section>
      {/* ===== WIDGET CUSTOMIZATION PREVIEW ===== */}
      <section className="relative px-4 py-14">
        <div className="max-w-6xl mx-auto">
          <SectionHeader

            title={t('landing.widget.title')}
            description={t('landing.widget.description')}
            labelColor="pink"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center mt-12">
            {/* Controls */}
            <div className="space-y-6">
              {/* Color Picker */}
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Palette className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-semibold text-gray-900 dark:text-white">{t('landing.widget.color')}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {colorPresets.map((color) => (
                    <button
                      key={color} aria-label={color} aria-pressed={widgetColor===color}
                      onClick={() => setWidgetColor(color)}
                      className={`w-10 h-10 rounded-full border-2 transition-transform hover:scale-110 ${widgetColor === color ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Position Toggle */}
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Move className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-semibold text-gray-900 dark:text-white">{t('landing.widget.position')}</h3>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setWidgetPosition('bottom-left')}
                    className={`flex-1 px-4 py-2 rounded-lg border-2 font-medium transition-colors ${widgetPosition === 'bottom-left' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300' : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'}`}
                  >
                    {t('landing.widget.left')}
                  </button>
                  <button
                    onClick={() => setWidgetPosition('bottom-right')}
                    className={`flex-1 px-4 py-2 rounded-lg border-2 font-medium transition-colors ${widgetPosition === 'bottom-right' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300' : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'}`}
                  >
                    {t('landing.widget.right')}
                  </button>
                </div>
              </div>

              {/* Easy Install Callout */}
              <div className="bg-gradient-to-r from-indigo-50 to-indigo-50 dark:from-indigo-900/20 dark:to-indigo-900/20 rounded-xl p-6 border border-indigo-100 dark:border-indigo-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                    <Copy className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white">{t('landing.widget.easyInstall')}</h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{t('landing.widget.easyInstallDesc')}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div>
              <BrowserMockup url="sayt.az" className="w-full min-h-[400px] aspect-[4/3]">
                <div className="p-4 space-y-3 bg-gray-50 dark:bg-gray-800 h-full relative">
                  <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
                  <div className="h-4 bg-gray-100 dark:bg-gray-700/50 rounded w-full" />
                  <div className="h-4 bg-gray-100 dark:bg-gray-700/50 rounded w-5/6" />
                  <WidgetPreview
                    primaryColor={widgetColor}
                    position={widgetPosition}
                    greetingMessage={t('landing.hero.widgetGreeting')}
                    headerText={t('landing.widgetHeader')}
                  />
                </div>
              </BrowserMockup>
            </div>
          </div>
        </div>
      </section>


    <section id="pricing" className={s.price}>
      <div><h2>{t('landing.pricing.planTitle')}</h2>
        <button onClick={start}>{t('landing.pricing.cta')} <ArrowRight size={18}/></button>
      </div>
      <ul>{[1,2,3,4,5,6].map(n=><li key={n}><Check size={16}/>{t('landing.pricing.feature'+n)}</li>)}</ul>
    </section>
  </div>
}
