import path from 'node:path'
import { describe, expect, it } from 'vitest'

const checkoutConfig = require('../base/checkout.playwright.config')
const walkthroughConfig = require('./checkout.walkthrough.config')
const { PACES } = require('../../scripts/walkthrough/pace')

describe('the checkout smoke config for a walkthrough recording', () => {
  it('records video and a trace, slowed to the pace of a human pressing a button', () => {
    expect(walkthroughConfig.use.video).toBe('on')
    expect(walkthroughConfig.use.trace).toBe('on')
    expect(walkthroughConfig.use.launchOptions.slowMo).toBe(
      PACES.human.beforePressMs
    )
  })

  it('keeps every other setting of the checkout config and writes into the walkthrough results', () => {
    expect(walkthroughConfig.testMatch).toBe(checkoutConfig.testMatch)
    expect(walkthroughConfig.use.actionTimeout).toBe(
      checkoutConfig.use.actionTimeout
    )
    expect(path.basename(walkthroughConfig.outputDir)).toBe('checkout-smoke')
  })
})
