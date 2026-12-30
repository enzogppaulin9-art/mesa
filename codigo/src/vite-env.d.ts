/// <reference types="vite/client" />
declare const __FEITO__: string
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
interface WindowEventMap {
  beforeinstallprompt: BeforeInstallPromptEvent
}
