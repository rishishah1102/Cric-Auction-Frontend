import './ui.css'
import { useRef, useState } from 'react'
import { imgUrl, photoRot, rotStyle, uploadImage, withRot } from '../../lib/cloudinary'
import Button from './Button'
import Icon from './Icon'

// Cover image picker: uploads to Cloudinary and reports the hosted URL.
export default function ImageField({ label, value, onChange, error, rotatable = false }) {
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [upErr, setUpErr] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setUpErr('')
    try {
      onChange(await uploadImage(file))
    } catch (err) {
      setUpErr(err.message)
    } finally {
      setUploading(false)
    }
  }
  const msg = upErr || error

  return (
    <div className="group image-field">
      <span className="field-label">{label}</span>
      <div className="img-row">
        {value ? <img className="img-thumb" src={imgUrl(value, 128)} style={rotatable ? rotStyle(value) : undefined} width="64" height="64" alt="" decoding="async" /> : <span className="img-thumb blank" aria-hidden="true"><Icon name="camera" /></span>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
        <Button variant="ghost" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />{value ? 'Change' : 'Upload'}</Button>
        {value && rotatable && (
          <Button variant="ghost" size="sm" onClick={() => onChange(withRot(value, photoRot(value) + 90))} aria-label="Rotate photo a quarter turn">
            <Icon name="rotate" size={16} />Rotate
          </Button>
        )}
        {value && <button type="button" className="text-link" onClick={() => { setUpErr(''); onChange('') }}>Remove</button>}
      </div>
      {msg && <p className="field-msg err">{msg}</p>}
    </div>
  )
}
