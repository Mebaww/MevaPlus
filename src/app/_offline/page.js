import React from 'react';

const OfflinePage = () => {
  return (
    <div style={{ textAlign: 'center', paddingTop: '50px' }}>
      <h1>You Are Offline 😔</h1>
      <p>It looks like youre not connected to the internet.</p>
      <p>Please check your connection and try again.</p>
    </div>
  );
};

export default OfflinePage;