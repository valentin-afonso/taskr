import { cn } from '#/lib/utils'

// Decorative: always rendered next to the "Taskr" text, which carries the name for screen readers.
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path
        d="M19.5 4H4.5C3.11929 4 2 4.89543 2 6V8C2 9.10457 3.11929 10 4.5 10H19.5C20.8807 10 22 9.10457 22 8V6C22 4.89543 20.8807 4 19.5 4Z"
        fill="black"
        stroke="black"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.1111 14H11.8889C10.2934 14 9 14.8954 9 16V18C9 19.1046 10.2934 20 11.8889 20H19.1111C20.7066 20 22 19.1046 22 18V16C22 14.8954 20.7066 14 19.1111 14Z"
        fill="black"
        stroke="black"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
