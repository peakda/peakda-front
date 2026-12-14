'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface YearPopoverProps {
  years: number[]
  value: number
  onChange: (year: number) => void
}

// SCR-022f 연도 선택. 알약 버튼은 Figma 그대로이고, 펼친 목록은 Figma 에 없어 서비스 토큰으로 맞춘 것이다.
export function YearPopover({ years, value, onChange }: YearPopoverProps) {
  const [open, setOpen] = useState(false)

  return (
    <div
      className="relative shrink-0"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="bg-bg-primary border-border-primary text-text-primary flex cursor-pointer items-center gap-0.5 rounded-full border py-[5px] pr-2 pl-3 text-[13px] leading-[1.4] font-semibold tracking-[0.01em] whitespace-nowrap"
      >
        {value}년
        <ChevronDown
          aria-hidden
          className={cn('text-icon-secondary size-4 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <>
          {/* 목록 바깥을 누르면 닫는다. */}
          <button
            type="button"
            aria-label="연도 선택 닫기"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <ul
            role="listbox"
            aria-label="연도 선택"
            className="bg-bg-primary border-border-primary absolute top-full left-0 z-20 mt-1.5 flex min-w-full flex-col gap-0.5 rounded-xl border p-1 shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
          >
            {years.map((year) => {
              const selected = year === value
              return (
                <li key={year} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      if (!selected) onChange(year)
                    }}
                    className={cn(
                      'w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm leading-[1.5] whitespace-nowrap',
                      selected
                        ? 'bg-bg-secondary text-text-primary font-bold'
                        : 'text-text-tertiary font-medium'
                    )}
                  >
                    {year}년
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
