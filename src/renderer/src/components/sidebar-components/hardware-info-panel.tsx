import { useAppStore } from '@/stores/app-store'
import { useOnboardingStore } from '@/stores/onboarding-store'
import {
  CpuIcon,
  HardDriveIcon,
  MonitorIcon,
  GraphicsCardIcon,
  WarningIcon,
  ArrowCounterClockwiseIcon
} from '@phosphor-icons/react'
import type { InferenceDevice } from '@/stores/onboarding-store'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '../ui/spinner'

// The packaged backend can take ~10s to start (PyInstaller unpacks itself first).
const HARDWARE_TIMEOUT_MS = 30000

const DEVICE_CONFIG: Record<InferenceDevice, { label: string; icon: React.ReactNode }> = {
  cuda: { label: 'CUDA', icon: <GraphicsCardIcon size={16} className="shrink-0 text-green-500" /> },
  mps: { label: 'MPS', icon: <CpuIcon size={16} className="shrink-0 text-purple-500" /> },
  cpu: { label: 'CPU', icon: <CpuIcon size={16} className="shrink-0 text-blue-500" /> }
}

export function HardwareInfoPanel() {
  const hardwareInfo = useAppStore((s) => s.hardwareInfo)
  const detect = useOnboardingStore((s) => s.detectHardware)
  const [failed, setFailed] = useState(false)
  const [detecting, setDetecting] = useState(false)

  const runDetect = useCallback(async () => {
    setDetecting(true)
    setFailed(false)
    const ok = await detect().catch(() => false)
    setDetecting(false)
    if (!ok) setFailed(true)
  }, [detect])

  // Auto-detect once the backend is running, whenever nothing has been detected yet.
  useEffect(() => {
    if (hardwareInfo) return
    let done = false
    const timer = setTimeout(() => {
      if (!done) {
        done = true
        setFailed(true)
      }
    }, HARDWARE_TIMEOUT_MS)

    const onStatus = (status: string): void => {
      if (done) return
      if (status === 'running') {
        done = true
        clearTimeout(timer)
        void runDetect()
      } else if (status === 'error' || status === 'stopped') {
        done = true
        clearTimeout(timer)
        setFailed(true)
      }
    }

    const unsubscribe = window.api.backend.onStatusChanged((s) => onStatus(s.status))
    window.api.backend.getStatus().then((s) => {
      // 'stopped' is also the initial state before the backend is spawned; only trust 'running'/'error' here.
      if (s.status === 'running' || s.status === 'error') onStatus(s.status)
    })

    return () => {
      done = true
      clearTimeout(timer)
      unsubscribe()
    }
  }, [hardwareInfo, runDetect])

  if (!hardwareInfo) {
    if (failed && !detecting) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 text-xs text-center">
          <div className="flex flex-col gap-1">
            <div className="flex items-start gap-1 text-amber-600 dark:text-amber-400">
              <WarningIcon size={16} className="shrink-0" />
              <span className="font-medium">Hardware detection failed</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">Try to detect hardware.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={runDetect}
            className="flex items-center gap-1"
          >
            <ArrowCounterClockwiseIcon size={16} />
            Detect
          </Button>
        </div>
      )
    }

    return (
      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Spinner className="h-4 w-4 text-sidebar-foreground" />
        <span>Checking hardware...</span>
      </div>
    )
  }

  const { os, inferenceDevice, deviceName, availableMemory } = hardwareInfo
  const device = DEVICE_CONFIG[inferenceDevice]

  return (
    <div className="flex flex-col justify-center gap-2.5 rounded-md px-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-1.5 min-w-0">
        <MonitorIcon size={16} className="shrink-0 text-sidebar-foreground" />
        <span className="truncate">{os}</span>
      </div>

      <div className="flex items-center gap-1.5 min-w-0">
        {device.icon}
        <span className="truncate">{deviceName}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <HardDriveIcon size={16} className="shrink-0 text-sky-500" />
        <span>RAM: {availableMemory}</span>
      </div>
    </div>
  )
}
