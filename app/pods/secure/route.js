import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { action } from '@ember/object';

const fail = (error) => {
  console.error(error);
  return this.auth.reset();
};

export default class SecureRoute extends Route {
  @service api;
  @service auth;
  @service store;

  async model() {
    if (!this.auth.rt) {
      console.error('no refresh token');
      console.error('reset and redirect');
      return this.auth.reset();
    }

    console.log('✅ rt');

    if (!this.auth.at) {
      const url = `${this.api.host}/v1/auth/access-token`;
      const request = new Request(url, {
        method: 'POST',
        mode: 'cors',
        headers: new Headers(this.api.headers),
        body: JSON.stringify({ refresh_token: this.auth.rt })
      });
      const response = await fetch(request).catch(fail);
      if (response.status !== 200) {
        console.error('unable to get access token');
        return this.auth.reset();
      }
      const body = await response.json().catch(fail);
      const at = body['access-token'];
      this.auth.at = at;
    }

    console.log('✅ at');

    if (!this.auth.user) {
      const url = `${this.api.host}/v1/auth/user?include=person`;
      const request = new Request(url, {
        method: 'GET',
        mode: 'cors',
        headers: new Headers(this.api.headers)
      });
      const response = await fetch(request).catch(fail);
      if (response.status !== 200) {
        console.error('unable to get auth user');
        return this.auth.reset();
      }
      const payload = await response.json().catch(fail);

      // Serialise the data and store
      this.store.pushPayload(payload);

      // Find the stored user record and set it onto the auth service for global use
      this.auth.user = this.store.peekRecord('user', payload.data.id);
    }

    console.log('✅ auth user', this.auth.user.email);
    console.log(
      '✅ auth person',
      this.auth.user.belongsTo('person').value()?.fullName
    );
  }

  @action
  error(response) {
    console.error(response);
    console.warn('Authentication failed...');
    console.warn('Reseting authentication data');
    console.warn('Showing user button to login.');

    // Reset all auth tokens and data without redirecting to login.
    this.auth.reset(false);

    // Returning true allows the error to bubble up the route tree which triggers the error
    // templates to show
    return true;
  }
}
