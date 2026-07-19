import React from 'react'
import Top from './components/top'
import Username from './components/username'

function App() {
  return (
    <div className="App">
  <Top />
  <br />
    <div style={{ display: 'flex', justifyContent: 'center', height: '100vh', flexWrap: 'wrap' }}>
      <div style={{ display: 'block', textAlign: 'center', marginTop: '50px' }}>
        <h1 style={{ textAlign: 'center', fontSize: '60px' }}>즉석에서 보는<br /> 내 GITHUB 분석</h1>
        <p>깃허브 사용자명만으로 쉽고 간단하게 분석!</p>
        <Username />
      </div>
    </div>
    </div>
  )
}

export default App