const SCROLL_STORAGE_KEY = 'animal-identification-scroll-y'

const keepsScrollPosition = (action) =>
  typeof action === 'string' &&
  (action.startsWith('save:') || action.startsWith('remove:'))

function restoreScrollPosition() {
  const savedScrollY = sessionStorage.getItem(SCROLL_STORAGE_KEY)
  if (savedScrollY === null) {
    return
  }
  sessionStorage.removeItem(SCROLL_STORAGE_KEY)
  const scrollToSaved = () => window.scrollTo(0, Number(savedScrollY))
  scrollToSaved()
  requestAnimationFrame(() => requestAnimationFrame(scrollToSaved))
}

function initAnimalIdentificationScroll() {
  const form = document.querySelector('.app-animal-identification-form')
  if (!form) {
    return
  }
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual'
  }
  form.addEventListener('submit', (event) => {
    const action = event.submitter?.value
    if (keepsScrollPosition(action)) {
      sessionStorage.setItem(SCROLL_STORAGE_KEY, String(window.scrollY))
    }
  })
  restoreScrollPosition()
}

window.GOVUKPrototypeKit.documentReady(initAnimalIdentificationScroll)
