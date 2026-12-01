import { useRouteError, isRouteErrorResponse } from 'react-router-dom'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export function RouteErrorBoundary() {
  const error = useRouteError()
  console.error('Error capturado por RouteErrorBoundary:', error)

  let errorMessage = 'Ha ocurrido un error inesperado al cargar la página.'
  if (isRouteErrorResponse(error)) {
    errorMessage = error.statusText || error.data?.message || errorMessage
  } else if (error instanceof Error) {
    errorMessage = error.message
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xl p-8 max-w-md w-full text-center space-y-4">
        <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">Algo no salió como esperábamos</h2>
          <p className="text-sm text-gray-500 mt-2 font-mono bg-gray-50 p-2.5 rounded-lg border border-gray-100 break-words text-left">
            {errorMessage}
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Recargar aplicación
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-semibold transition-colors"
          >
            Ir al inicio
          </a>
        </div>
      </div>
    </div>
  )
}
