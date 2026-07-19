import React from 'react';

function Username() {
  return (
    <div className="username" style={{ marginTop: '100px', padding: '10px 20px', backgroundColor: '#ffffff', width: '50vw', textAlign: 'center' }}>
      <input placeholder="GitHub username" style={{ width: '100%', padding: '10px', borderRadius: '40px', height: '40px', boxShadow: '0 0px 50px rgba(0, 0, 0, 0.3)', border: 'none'}} />
      <button style={{ marginTop: '30px', width: '20%', padding: '10px', backgroundColor: '#007bff', color: '#ffffff', border: 'none', borderRadius: '40px', cursor: 'pointer' }}>Analyze</button>
    </div>
  );
}

export default Username;