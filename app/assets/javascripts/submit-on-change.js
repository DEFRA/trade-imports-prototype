window.GOVUKPrototypeKit.documentReady(() => {
  document.querySelectorAll('[data-submit-on-change]').forEach((select) => {
    select.addEventListener('change', () => select.form.submit())
  })
})
