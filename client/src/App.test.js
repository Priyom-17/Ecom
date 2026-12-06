import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import App from './App';
import { AuthProvider } from './context/auth';
import { CartProvider } from './context/cartcontext';

jest.mock('axios');

beforeEach(() => localStorage.clear());

test('loads products, adds one to the cart and shows cash on delivery', async () => {
  axios.get.mockResolvedValue({
    data: [{ _id: 'mouse', name: 'Wireless mouse', description: 'A compact mouse', price: 500, stock: 2 }],
  });
  render(
    <MemoryRouter>
      <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Wireless mouse')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
  fireEvent.click(screen.getByRole('link', { name: 'View cart' }));
  expect(screen.getByRole('heading', { name: 'Your Cart' })).toBeInTheDocument();
  expect(screen.getByText(/cash on delivery/i)).toBeInTheDocument();
  expect(screen.getByText(/560\.00/)).toBeInTheDocument();
});

test('combines text search and category filters', async () => {
  axios.get.mockResolvedValue({ data: [
    { _id: 'mouse', name: 'Travel mouse', category: 'Accessories', description: 'Portable', price: 500 },
    { _id: 'speaker', name: 'Travel speaker', category: 'Audio', description: 'Portable', price: 1000 },
  ] });
  render(
    <MemoryRouter>
      <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Travel mouse')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'portable' } });
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Audio' } });
  expect(screen.getByText('Travel speaker')).toBeInTheDocument();
  expect(screen.queryByText('Travel mouse')).toBeNull();
});
