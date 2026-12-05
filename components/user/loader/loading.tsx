import "./loading.css"

function PlantLoadingScreen({
  title,
  message,
}: {
  title: string
  message: string
}) {
  return (
    <div className="plant-loading" role="status" aria-live="polite">
      <div className="plant-loading__mark" aria-hidden="true">
        <svg className="plant-loading__orbit" viewBox="0 0 52 52">
          <circle className="plant-loading__track" cx="26" cy="26" r="23" />
          <circle className="plant-loading__progress" cx="26" cy="26" r="23" />
        </svg>
        <span className="plant-loading__seed" />
      </div>
      <p className="plant-loading__title">{title}</p>
      <p className="plant-loading__message">{message}</p>
    </div>
  )
}

export function PaymentLoading() {
  return (
    <PlantLoadingScreen
      title="Starting your plant"
      message="Payment successful. Getting your garden ready…"
    />
  )
}

export function UserAccessLoading() {
  return (
    <PlantLoadingScreen
      title="Welcome to Plantito"
      message="Checking your account and preparing your garden…"
    />
  )
}
