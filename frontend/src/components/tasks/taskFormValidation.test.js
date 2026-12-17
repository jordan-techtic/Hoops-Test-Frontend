import { describe, expect, it } from 'vitest'
import {
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
  getNextTaskStatus,
  validateTaskDescription,
  validateTaskDueDate,
  validateTaskStatus,
  validateTaskTitle,
} from './taskFormValidation.js'

describe('getNextTaskStatus', () => {
  it('cycles todo → in_progress → done → todo', () => {
    expect(getNextTaskStatus('todo')).toBe('in_progress')
    expect(getNextTaskStatus('in_progress')).toBe('done')
    expect(getNextTaskStatus('done')).toBe('todo')
  })
})

describe('validateTaskTitle', () => {
  it('requires a title', () => {
    expect(validateTaskTitle('')).toBe('Title is required.')
    expect(validateTaskTitle('   ')).toBe('Title is required.')
  })

  it('rejects titles shorter than the minimum length', () => {
    expect(validateTaskTitle('ab')).toBe(
      `Title must be at least ${TITLE_MIN_LENGTH} characters.`,
    )
  })

  it('rejects titles longer than the maximum length', () => {
    const longTitle = 'a'.repeat(TITLE_MAX_LENGTH + 1)
    expect(validateTaskTitle(longTitle)).toBe(
      `Title must be at most ${TITLE_MAX_LENGTH} characters.`,
    )
  })

  it('accepts valid titles', () => {
    expect(validateTaskTitle('Fix signup')).toBe(true)
    expect(validateTaskTitle('a'.repeat(TITLE_MAX_LENGTH))).toBe(true)
  })
})

describe('validateTaskDescription', () => {
  it('requires a description', () => {
    expect(validateTaskDescription('')).toBe('Description is required.')
  })

  it('rejects descriptions over the limit', () => {
    expect(validateTaskDescription('x'.repeat(501))).toBe(
      'Description must be at most 500 characters.',
    )
  })

  it('accepts valid descriptions', () => {
    expect(validateTaskDescription('Ship the feature.')).toBe(true)
  })
})

describe('validateTaskStatus', () => {
  it('requires a status', () => {
    expect(validateTaskStatus('')).toBe('Status is required.')
  })

  it('rejects unknown statuses', () => {
    expect(validateTaskStatus('blocked')).toBe('Select a valid status.')
  })

  it('accepts workflow statuses', () => {
    expect(validateTaskStatus('todo')).toBe(true)
    expect(validateTaskStatus('in_progress')).toBe(true)
    expect(validateTaskStatus('done')).toBe(true)
  })
})

describe('validateTaskDueDate', () => {
  it('requires a due date', () => {
    expect(validateTaskDueDate('')).toBe('Due date is required.')
  })

  it('rejects invalid date strings', () => {
    expect(validateTaskDueDate('not-a-date')).toBe('Enter a valid due date.')
  })

  it('accepts ISO dates', () => {
    expect(validateTaskDueDate('2026-12-31')).toBe(true)
  })
})