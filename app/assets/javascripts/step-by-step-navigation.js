;(function () {
  var nav = document.querySelector('.step-nav')
  var showAllButton = nav.querySelector('.step-nav__show-all')
  var stepButtons = nav.querySelectorAll('.step-nav__toggle-button')

  function setStepState(button, expanded) {
    button.setAttribute('aria-expanded', String(expanded))
    var panel = document.getElementById(button.getAttribute('aria-controls'))
    panel.toggleAttribute('hidden', !expanded)
  }

  function setShowAllState(expanded) {
    showAllButton.setAttribute('aria-expanded', String(expanded))
    showAllButton.querySelector('.step-nav__show-all-text').textContent =
      expanded ? nav.dataset.hideAllText : nav.dataset.showAllText
  }

  nav.addEventListener('click', function (event) {
    var toggleButton = event.target.closest('.step-nav__toggle-button')
    if (toggleButton) {
      setStepState(
        toggleButton,
        toggleButton.getAttribute('aria-expanded') !== 'true'
      )
      setShowAllState(
        Array.prototype.every.call(stepButtons, function (button) {
          return button.getAttribute('aria-expanded') === 'true'
        })
      )
      return
    }
    if (event.target.closest('.step-nav__show-all')) {
      var expandAll = showAllButton.getAttribute('aria-expanded') !== 'true'
      Array.prototype.forEach.call(stepButtons, function (button) {
        setStepState(button, expandAll)
      })
      setShowAllState(expandAll)
    }
  })
})()
