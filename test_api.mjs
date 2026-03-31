import http from 'http';

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/dashboards?dateRange=mtd',
  method: 'GET',
  headers: {
    // I need to hit the api but I don't have a session.
    // However, I can just create a unit test file and run it inside the Next.js context.
  }
};
// actually, I'll just write a script that connects to the PG database and executes the exact same sql code until I find the error
