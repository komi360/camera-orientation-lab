/**
 * camera-orientation-lab
 * 横向き時のカメラプレビュー画角ずれを調査するサンドボックス
 */

import React, { useEffect, useRef, useState } from 'react'
import {
  Dimensions,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import Orientation from 'react-native-orientation-locker'
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
} from 'react-native-vision-camera'

// ─── 実験パラメータ ────────────────────────────────────────────────────────────
// ここの値を切り替えながら画角の変化を観察する

type ResizeMode = 'cover' | 'contain'
type OrientationLock = 'portrait' | 'landscape' | 'none'
type OutputOrientation = 'device' | 'preview' | 'portrait'

const RESIZE_MODES: ResizeMode[] = ['cover', 'contain']
const ORIENTATION_LOCKS: OrientationLock[] = ['portrait', 'landscape', 'none']
const OUTPUT_ORIENTATIONS: OutputOrientation[] = ['device', 'preview', 'portrait']

// ─── メインコンポーネント ───────────────────────────────────────────────────────
export default function App() {
  const device = useCameraDevice('back')
  const cameraRef = useRef<Camera>(null)

  // 実験スイッチ
  const [resizeMode, setResizeMode] = useState<ResizeMode>('cover')
  const [orientationLock, setOrientationLock] = useState<OrientationLock>('portrait')
  const [outputOrientation, setOutputOrientation] = useState<OutputOrientation>('device')
  const [use1080p, setUse1080p] = useState(true)

  // ログ
  const [screenSize, setScreenSize] = useState(Dimensions.get('window'))
  const [physicalOri, setPhysicalOri] = useState('unknown')

  // フォーマット
  const format = useCameraFormat(device, [
    { videoResolution: use1080p ? { width: 1920, height: 1080 } : { width: 1280, height: 720 } },
    { fps: 60 },
  ])

  // 向きロック適用
  useEffect(() => {
    if (orientationLock === 'portrait')   Orientation.lockToPortrait()
    else if (orientationLock === 'landscape') Orientation.lockToLandscape()
    else Orientation.unlockAllOrientations()
    return () => { Orientation.lockToPortrait() }
  }, [orientationLock])

  // 物理向きのモニタリング
  useEffect(() => {
    const handler = (ori: string) => {
      setPhysicalOri(ori)
    }
    if (typeof Orientation.getDeviceOrientation === 'function') {
      Orientation.getDeviceOrientation(setPhysicalOri)
    }
    Orientation.addDeviceOrientationListener(handler)
    return () => Orientation.removeDeviceOrientationListener(handler)
  }, [])

  // 画面サイズ変化の追跡
  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => {
      setScreenSize(window)
    })
    return () => sub.remove()
  }, [])

  if (!device) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.label}>カメラデバイスが見つかりません</Text>
      </SafeAreaView>
    )
  }

  return (
    <View style={styles.root}>
      {/* カメラプレビュー */}
      <Camera
        ref={cameraRef}
        style={styles.camera}
        device={device}
        format={format}
        isActive={true}
        video={true}
        resizeMode={resizeMode}
        outputOrientation={outputOrientation}
      />

      {/* オーバーレイUI */}
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        {/* ログ表示 */}
        <View style={styles.logBox}>
          <Text style={styles.logText}>画面: {Math.round(screenSize.width)}×{Math.round(screenSize.height)}</Text>
          <Text style={styles.logText}>物理向き: {physicalOri}</Text>
          <Text style={styles.logText}>
            フォーマット: {format ? `${format.videoWidth}×${format.videoHeight}` : '---'}
          </Text>
          <Text style={styles.logText}>resizeMode: {resizeMode}</Text>
          <Text style={styles.logText}>orientationLock: {orientationLock}</Text>
          <Text style={styles.logText}>outputOrientation: {outputOrientation}</Text>
        </View>

        {/* 実験コントロール */}
        <ScrollView style={styles.controls} contentContainerStyle={styles.controlsContent}>
          <ToggleGroup
            label="resizeMode"
            options={RESIZE_MODES}
            value={resizeMode}
            onChange={v => setResizeMode(v as ResizeMode)}
          />
          <ToggleGroup
            label="orientationLock"
            options={ORIENTATION_LOCKS}
            value={orientationLock}
            onChange={v => setOrientationLock(v as OrientationLock)}
          />
          <ToggleGroup
            label="outputOrientation"
            options={OUTPUT_ORIENTATIONS}
            value={outputOrientation}
            onChange={v => setOutputOrientation(v as OutputOrientation)}
          />
          <Row label="1080p (off=720p)">
            <Switch value={use1080p} onValueChange={setUse1080p} />
          </Row>
        </ScrollView>
      </SafeAreaView>
    </View>
  )
}

// ─── サブコンポーネント ─────────────────────────────────────────────────────────

function ToggleGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <View style={styles.toggleGroup}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <View style={styles.toggleRow}>
        {options.map(opt => (
          <TouchableOpacity
            key={opt}
            style={[styles.toggleBtn, value === opt && styles.toggleBtnActive]}
            onPress={() => onChange(opt)}
          >
            <Text style={[styles.toggleBtnText, value === opt && styles.toggleBtnTextActive]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.toggleLabel}>{label}</Text>
      {children}
    </View>
  )
}

// ─── スタイル ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  camera: { ...StyleSheet.absoluteFillObject },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  logBox: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    margin: 10,
    borderRadius: 8,
  },
  logText: { color: '#0f0', fontFamily: 'monospace', fontSize: 12, lineHeight: 18 },
  controls: {
    maxHeight: 260,
    backgroundColor: 'rgba(0,0,0,0.7)',
    margin: 10,
    borderRadius: 8,
  },
  controlsContent: { padding: 10, gap: 12 },
  toggleGroup: { gap: 6 },
  toggleLabel: { color: '#fff', fontSize: 12, fontWeight: '600' },
  toggleRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#666',
  },
  toggleBtnActive: { backgroundColor: '#fff', borderColor: '#fff' },
  toggleBtnText: { color: '#aaa', fontSize: 12 },
  toggleBtnTextActive: { color: '#000' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: '#fff', fontSize: 16 },
})
