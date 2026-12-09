import { LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"

type GoogleAuthButtonProps = {
  disabled: boolean
  loading: boolean
  onClick: () => void
}

export function GoogleAuthButton({
  disabled,
  loading,
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <Button
      className="h-12 w-full gap-3 rounded-full border-[#dfe5dd] bg-white text-[15px] font-semibold text-[#1a1a1a] hover:border-[#82A767] hover:bg-[#f7faf6]"
      disabled={disabled}
      onClick={onClick}
      type="button"
      variant="outline"
    >
      {loading ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <svg
          aria-hidden="true"
          className="size-5"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.85 0-5.27-1.92-6.13-4.5H2.18v2.84A11 11 0 0 0 12 23Z"
          />
          <path
            fill="#FBBC05"
            d="M5.87 14.13A6.6 6.6 0 0 1 5.52 12c0-.74.13-1.45.35-2.13V7.03H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.97l3.69-2.84Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.58c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.21 14.97 0 12 0 7.27 0 3.18 2.7 1.18 7.03l4.69 2.84c.86-2.58 3.28-4.5 6.13-4.5Z"
          />
        </svg>
      )}
      {loading ? "Connecting to Google…" : "Continue with Google"}
    </Button>
  )
}
