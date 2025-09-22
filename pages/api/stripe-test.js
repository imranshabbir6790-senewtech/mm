import { stripe } from '../../services/stripe';

export default async function handler(req, res) {
  try {
    const account = await stripe.accounts.retrieve();
    res.status(200).json({ ok: true, account });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
}
