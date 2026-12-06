import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/auth';

const endpoint = `${process.env.REACT_APP_API || ''}/api/v1/auth/profile`;

export default function Profile() {
  const [auth] = useAuth();
  const token = auth.token?.accestoken;
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setProfile(null);
    setMessage('');
    if (!token) return;
    const controller = new AbortController();
    axios.get(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(({ data }) => setProfile(data)).catch(() => {
      if (!controller.signal.aborted) setMessage('Could not load your profile.');
    });
    return () => controller.abort();
  }, [token]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const { data } = await axios.patch(endpoint, profile, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProfile(data);
      setMessage('Profile saved.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  return <main className="container">
    <h1>My profile</h1>
    {!token ? <Link to="/login">Sign in to edit your profile</Link> : profile ? (
      <form onSubmit={save}>
        <fieldset disabled={saving}>
          <p>{profile.email}</p>
          {[
            { key: 'name', label: 'Name', maxLength: 100, required: true },
            { key: 'phone', label: 'Mobile number', maxLength: 11, required: true, pattern: '01[3-9][0-9]{8}' },
            { key: 'address', label: 'Address', maxLength: 300 },
          ].map(({ key, label, ...rules }) => (
            <label key={key} className="d-block mb-3">{label}
              <input className="form-control" {...rules} value={profile[key] || ''}
                onChange={event => setProfile({ ...profile, [key]: event.target.value })} />
            </label>
          ))}
          <button className="btn btn-primary">Save profile</button>
        </fieldset>
      </form>
    ) : !message && <p role="status">Loading profile…</p>}
    {message && <p role="status">{message}</p>}
  </main>;
}
