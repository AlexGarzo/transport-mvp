import { Truck } from 'lucide-react'

export function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center space-y-3">
        <Truck className="w-10 h-10 text-blue-600 mx-auto animate-pulse" />
        <p className="text-sm text-gray-500">Cargando módulo...</p>
      </div>
    </div>
  )
}
