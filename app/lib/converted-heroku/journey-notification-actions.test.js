import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  amendInProgressSession,
  expectOneLog,
  expectOneLogAmongOthers,
  journeyContext,
  quietInfoLog,
  requestWithCookie,
  templateBeingMadeSession
} from '../../../test-support/converted-journey-context'
import { listedNotifications } from './dashboard-notifications'
import { notificationTypeOfCategoryLabel } from './notification-types'
import { exampleTemplates } from './templates'

const JOURNEYS = [
  { journeyId: 'sign-in-to-dashboard', homePageId: 'dashboard-home' },
  { journeyId: 'cross-journey-dashboard', homePageId: 'home' },
  { journeyId: 'import-notification', homePageId: 'home' }
]

afterEach(() => {
  vi.restoreAllMocks()
})

describe.each(JOURNEYS)(
  'the notification and template actions of $journeyId',
  ({ journeyId, homePageId }) => {
    const hooks = require(`../${journeyId}/hooks`)
    const { contextWithChosenImportType, pageAddressOf, pageWordsOf } =
      journeyContext(journeyId)
    const [submittedExample] = listedNotifications(
      {},
      pageWordsOf('live-animals'),
      { notificationType: 'live-animals' }
    ).filter(({ reviewVariant }) => reviewVariant === 'submitted')
    const { reference } = submittedExample
    const [exampleTemplate] = exampleTemplates()

    const questionPageViewOf = (data) => {
      const ctx = {
        ...contextWithChosenImportType('origin-of-the-import', { data }),
        req: requestWithCookie()
      }
      hooks.context(ctx)
      return ctx.res.locals
    }

    it('gives a question page the template form actions while a template is made', () => {
      const words = pageWordsOf('origin-of-the-import').formActions.template

      expect(
        questionPageViewOf(templateBeingMadeSession()).formActions
      ).toEqual({
        mode: 'template',
        ...words,
        cancelHref: pageAddressOf('review-notification')
      })
    })

    it('gives a question page the amend form actions and this journey’s cancel amend address while a notification is amended', () => {
      const words = pageWordsOf('origin-of-the-import').formActions.amend

      const view = questionPageViewOf(amendInProgressSession(reference))

      expect(view.formActions).toEqual({ mode: 'amend', ...words })
      expect(view.cancelAmendHref).toBe(pageAddressOf('cancel-amend'))
    })

    it('confirms the amend on this journey’s amend page and starts it there, opening the review, logging once', () => {
      const info = quietInfoLog()
      const data = {}
      const model = {}
      hooks['amend-notification'].get(
        contextWithChosenImportType('amend-notification', {
          query: { reference }
        }),
        model
      )
      const ctx = contextWithChosenImportType('amend-notification', {
        query: { reference },
        data
      })

      const page = hooks['amend-notification']
      const outcome = page.process(ctx, page.validate(ctx).value)

      expect(model.amendAction).toBe(
        `${pageAddressOf('amend-notification')}?reference=${reference}`
      )
      expect(outcome).toEqual({
        redirect: pageAddressOf('review-notification')
      })
      expect(data.amendedNotificationReference).toBe(reference)
      expectOneLog(info, 'Amend started', { reference }, ctx)
    })

    it('resumes an amend on this journey’s amend page, opening the review', () => {
      quietInfoLog()

      expect(
        hooks['amend-notification'].load(
          contextWithChosenImportType('amend-notification', {
            query: { reference, resume: '1' }
          })
        )
      ).toEqual({ redirect: pageAddressOf('review-notification') })
    })

    it('cancels an amend back to the review of the amended notification', () => {
      quietInfoLog()
      const data = { amendedNotificationReference: reference }

      expect(
        hooks['cancel-amend'].load(
          contextWithChosenImportType('cancel-amend', { data })
        )
      ).toEqual({
        redirect: `${pageAddressOf('review-notification')}?reference=${reference}`
      })
    })

    it('copies a notification as new under a new reference, opening the overview, logging the copy once', () => {
      const info = quietInfoLog()
      const data = {}
      const ctx = contextWithChosenImportType('copy-as-new', {
        query: { reference },
        data
      })

      expect(hooks['copy-as-new'].load(ctx)).toEqual({
        redirect: pageAddressOf('notification-hub')
      })
      expect(data.notificationReference).not.toBe(reference)
      expectOneLogAmongOthers(
        info,
        'Notification copied as new',
        { sourceReference: reference, reference: data.notificationReference },
        ctx
      )
    })

    it('makes a template from a notification, opening the create template page', () => {
      quietInfoLog()
      const data = {}

      expect(
        hooks['make-template'].load(
          contextWithChosenImportType('make-template', {
            query: { reference },
            data
          })
        )
      ).toEqual({ redirect: pageAddressOf('create-template') })
      expect(data.templateBeingMade.madeFromReference).toBe(reference)
    })

    it.each(['copy-as-new', 'make-template'])(
      'returns an unknown reference on %s to this journey’s home and warns once',
      (pageId) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const ctx = contextWithChosenImportType(pageId, {
          query: { reference: 'GBN-NONE' }
        })

        expect(hooks[pageId].load(ctx)).toEqual({
          redirect: pageAddressOf(homePageId)
        })
        expectOneLog(
          warn,
          'Notification not found, redirected to the dashboard',
          { reference: 'GBN-NONE' },
          ctx
        )
      }
    )

    it('saves a template being made, opening the templates under the saved banner', () => {
      quietInfoLog()
      const data = { templateBeingMade: { name: 'Cattle' } }

      expect(
        hooks['save-template'].load(
          contextWithChosenImportType('save-template', { data })
        )
      ).toEqual({ redirect: pageAddressOf('templates') })
      expect(data.templatesBanner).toEqual({ kind: 'saved', name: 'Cattle' })
    })

    it('uses a template, opening the review of the draft it starts with the template’s type and answers', () => {
      quietInfoLog()
      const data = {}

      expect(
        hooks['use-template'].load(
          contextWithChosenImportType('use-template', {
            query: { template: exampleTemplate.id },
            data
          })
        )
      ).toEqual({ redirect: pageAddressOf('review-notification') })
      expect(data).toMatchObject({
        notificationType: notificationTypeOfCategoryLabel(
          exampleTemplate.categoryLabel
        ),
        portOfEntry: exampleTemplate.review.portOfEntry,
        importReason: exampleTemplate.review.reasonForImport
      })
    })

    it('changes a section of a template, opening that section page', () => {
      quietInfoLog()
      const data = {}

      const outcome = hooks['change-template-section'].load(
        contextWithChosenImportType('change-template-section', {
          query: { template: exampleTemplate.id, section: 'reason-for-import' },
          data
        })
      )

      expect(outcome).toEqual({ redirect: pageAddressOf('reason-for-import') })
      expect(data.templateBeingMade).toEqual({
        name: exampleTemplate.title,
        replacedTemplateId: exampleTemplate.id
      })
    })
  }
)

describe('creating a template on sign-in-to-dashboard', () => {
  const hooks = require('../sign-in-to-dashboard/hooks')
  const { contextWithChosenImportType, pageAddressOf } = journeyContext(
    'sign-in-to-dashboard'
  )
  const createTemplatePage = hooks['create-template']

  it('starts a live animals template on this journey’s create template page when live animals is chosen, going back to the templates', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = contextWithChosenImportType('create-template', {
      query: { new: '1' },
      data
    })

    expect(createTemplatePage.load(ctx)).toEqual({
      redirect: pageAddressOf('create-template')
    })
    expect(data).toMatchObject({
      notificationType: 'live-animals',
      templateBeingMade: {}
    })
    expectOneLog(
      info,
      'Template started with the chosen import type',
      { notificationType: 'live-animals' },
      ctx
    )

    const model = {}
    createTemplatePage.get(
      contextWithChosenImportType('create-template', { data }),
      model
    )
    expect(model.backLink).toBe(pageAddressOf('templates'))
  })

  it('asks the notification type of a new template when wild marine fish is chosen', () => {
    const info = quietInfoLog()
    const ctx = contextWithChosenImportType(
      'create-template',
      { query: { new: '1' }, data: {} },
      'marine-fish'
    )

    expect(createTemplatePage.load(ctx)).toEqual({
      redirect: pageAddressOf('notification-type')
    })
    expectOneLog(info, 'Template started', {}, ctx)
  })
})
